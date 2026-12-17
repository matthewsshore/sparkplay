'use server';
/** Prompt workbench actions (admins only; each action checks). */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  assumptions,
  checkReadiness,
  pixelTurn,
  startConversation,
  type EditClassifier,
  type PixelState,
  type TextModel,
} from '@sparkplay/pixel';
import {
  activatePromptVersion,
  asPixelPrompt,
  CLASSIFIER,
  exampleSpecs,
  getActiveClassifierRole,
  devKidModel,
  getPromptVersion,
  loadPersonas,
  runSimulation,
  savePromptVersion,
} from '@/admin/prompts';
import { runClassifierEval } from '@/admin/classifier-eval';
import { requireAdmin } from '@/admin/server';
import { getDb } from '@/db/client';
import { devPixelModel } from '@/pixel/dev-model';
import { devEditClassifier } from '@/pixel/dev-classifier';
import { singleton } from '@/singleton';
import { recordSpend } from '@/spend/spend';

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};

export async function savePromptAction(form: FormData) {
  const admin = await requireAdmin();
  const prompt = asPixelPrompt({
    template: text(form, 'template'),
    tone: {
      little: text(form, 'little'),
      middle: text(form, 'middle'),
      older: text(form, 'older'),
    },
    safety: text(form, 'safety'),
  });
  const result = await savePromptVersion(await getDb(), {
    prompt,
    note: text(form, 'note'),
    createdBy: admin.email,
  });
  if (result.errors)
    redirect(`/admin/prompts/new?error=${encodeURIComponent(result.errors.join(' '))}`);
  revalidatePath('/admin/prompts');
  redirect(`/admin/prompts/${result.version.id}`);
}

export async function activatePromptAction(form: FormData) {
  await requireAdmin();
  const id = text(form, 'versionId');
  await activatePromptVersion(await getDb(), id === 'default' ? null : id);
  revalidatePath('/admin/prompts');
  redirect('/admin/prompts');
}

/** Real model calls are allowed only when a key is set (the admin picks them explicitly). */
function hasKey() {
  return Boolean(process.env.SPARKPLAY_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY);
}

async function realModel(): Promise<TextModel & { costUsd: number }> {
  const { AnthropicModelClient, trackCost } = await import(
    /* turbopackIgnore: true */ '@sparkplay/model'
  );
  return trackCost(new AnthropicModelClient());
}

export interface TestTurn {
  state: PixelState;
  reply?: string;
  ready: boolean;
  missing: string[];
  assumptions: string[];
  safety?: string;
  error?: string;
}

/** One test-chat turn with a version's prompt (state lives in the admin's browser). */
export async function testTurnAction(input: {
  versionId: string;
  age: number;
  state: PixelState | null;
  message: string;
  model: 'dev' | 'real';
}): Promise<TestTurn> {
  await requireAdmin();
  const db = await getDb();
  const version = await getPromptVersion(db, input.versionId);
  const age = Math.min(12, Math.max(5, Math.round(input.age)));
  const state = input.state ?? startConversation(age);
  if (!version)
    return { state, ready: false, missing: [], assumptions: [], error: 'Unknown version.' };
  if (input.model === 'real' && !hasKey())
    return { state, ready: false, missing: [], assumptions: [], error: 'No API key is set.' };
  const model = input.model === 'real' ? await realModel() : devPixelModel();
  const result = await pixelTurn(state, input.message.slice(0, 500), model, {
    prompt: asPixelPrompt(version.prompt),
  });
  if ('costUsd' in model && typeof model.costUsd === 'number')
    await recordSpend(db, 'workbench', model.costUsd);
  return {
    state: result.state,
    reply: result.reply,
    ready: result.readiness.ready,
    missing: checkReadiness(
      result.state.draft,
      result.state.unsupported,
      result.state.guided,
    ).missing.map((m) => m.field),
    assumptions: assumptions(result.state.draft),
    safety: result.safety,
  };
}

/** Versions with a simulator run in progress (this server process). */
export async function runningRuns(): Promise<string[]> {
  await requireAdmin();
  return [...simRunning()];
}

function simRunning(): Set<string> {
  return singleton('prompt-sim-running', () => new Set<string>());
}

/** Starts a simulator run in the background; the page shows it when done. */
export async function runSimAction(form: FormData) {
  await requireAdmin();
  const db = await getDb();
  const version = await getPromptVersion(db, text(form, 'versionId'));
  if (!version) redirect('/admin/prompts');
  const model = text(form, 'model') === 'real' && hasKey() ? 'real' : 'dev';
  const all = loadPersonas();
  const count = Math.min(all.length, Math.max(1, Number(text(form, 'count')) || 5));
  const running = simRunning();
  if (!running.has(version.id)) {
    running.add(version.id);
    void (async () => {
      try {
        if (model === 'real') {
          const pixel = await realModel();
          const kid = await realModel();
          await runSimulation(db, version, {
            pixel,
            kid,
            personas: all.slice(0, count),
            model,
            cost: () => pixel.costUsd + kid.costUsd,
          });
        } else {
          await runSimulation(db, version, {
            pixel: devPixelModel(),
            kid: devKidModel(),
            personas: all.slice(0, count),
            model,
          });
        }
      } catch (error) {
        console.error(`[prompts] simulator run failed: ${(error as Error).message}`);
      } finally {
        running.delete(version.id);
      }
    })();
  }
  revalidatePath('/admin/prompts');
  redirect('/admin/prompts');
}

export async function saveClassifierAction(form: FormData) {
  const admin = await requireAdmin();
  const result = await savePromptVersion(await getDb(), {
    agent: CLASSIFIER,
    prompt: { role: text(form, 'role') },
    note: text(form, 'note'),
    createdBy: admin.email,
  });
  const error = result.errors ? `&error=${encodeURIComponent(result.errors.join(' '))}` : '';
  revalidatePath('/admin/prompts/classifier');
  redirect(`/admin/prompts/classifier?saved=1${error}`);
}

export async function activateClassifierAction(form: FormData) {
  await requireAdmin();
  const id = text(form, 'versionId');
  await activatePromptVersion(await getDb(), id === 'default' ? null : id, CLASSIFIER);
  revalidatePath('/admin/prompts/classifier');
  redirect('/admin/prompts/classifier');
}

export interface ClassifierTestResult {
  category?: string;
  summary?: string;
  reasons?: string[];
  drift?: number;
  error?: string;
}

/** Classifies one request against an example game, with a version's instructions. */
export async function testClassifierAction(input: {
  versionId: string;
  exampleId: string;
  request: string;
  model: 'dev' | 'real';
}): Promise<ClassifierTestResult> {
  await requireAdmin();
  const db = await getDb();
  const example = exampleSpecs().find((e) => e.id === input.exampleId);
  if (!example) return { error: 'Unknown example game.' };
  let role: string | undefined;
  if (input.versionId === 'live') role = (await getActiveClassifierRole(db)).role;
  else if (input.versionId !== 'default') {
    const version = await getPromptVersion(db, input.versionId, CLASSIFIER);
    if (!version) return { error: 'Unknown version.' };
    role = (version.prompt as { role?: string }).role;
  }
  if (input.model === 'real' && !hasKey()) return { error: 'No API key is set.' };
  let classify: EditClassifier;
  if (input.model === 'real') {
    const [{ classifyEditRequest }, { AnthropicModelClient, trackCost }] = await Promise.all([
      import(/* turbopackIgnore: true */ '@sparkplay/coder-agent'),
      import(/* turbopackIgnore: true */ '@sparkplay/model'),
    ]);
    const model = trackCost(new AnthropicModelClient());
    classify = async (options) => {
      const result = await classifyEditRequest({
        ...options,
        model,
        ...(role && { system: role }),
      });
      await recordSpend(db, 'workbench', model.costUsd);
      return result;
    };
  } else classify = devEditClassifier();
  const result = await classify({
    launch: example.spec,
    current: example.spec,
    request: input.request.slice(0, 500),
  });
  return {
    category: result.category,
    summary: result.summary,
    reasons: result.reasons,
    drift: result.drift,
  };
}

/** Evaluates a classifier version on the labelled change requests, in the background. */
export async function runClassifierEvalAction(form: FormData) {
  await requireAdmin();
  const db = await getDb();
  const version = await getPromptVersion(db, text(form, 'versionId'), CLASSIFIER);
  if (!version) redirect('/admin/prompts/classifier');
  const model = text(form, 'model') === 'real' && hasKey() ? 'real' : 'dev';
  const running = simRunning();
  if (!running.has(version.id)) {
    running.add(version.id);
    void (async () => {
      try {
        if (model === 'real') {
          const [{ classifyEditRequest }, { AnthropicModelClient, trackCost }] = await Promise.all([
            import(/* turbopackIgnore: true */ '@sparkplay/coder-agent'),
            import(/* turbopackIgnore: true */ '@sparkplay/model'),
          ]);
          const tracked = trackCost(new AnthropicModelClient());
          const system = (version.prompt as { role?: string }).role;
          await runClassifierEval(db, version, {
            classify: (options) =>
              classifyEditRequest({ ...options, model: tracked, ...(system && { system }) }),
            model,
            cost: () => tracked.costUsd,
          });
        } else {
          await runClassifierEval(db, version, { classify: devEditClassifier(), model });
        }
      } catch (error) {
        console.error(`[prompts] classifier evaluation failed: ${(error as Error).message}`);
      } finally {
        running.delete(version.id);
      }
    })();
  }
  revalidatePath('/admin/prompts/classifier');
  redirect('/admin/prompts/classifier');
}
