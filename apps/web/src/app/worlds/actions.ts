'use server';
/** Server actions for kids' worlds: start one, answer the cards, the picture rounds, retry. */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  canAskForChange,
  PICTURE_CHANGE_MAX,
  worldStepsFor,
  type WorldStepId,
} from '@sparkplay/pixel';
import { getDb } from '@/db/client';
import { requireKid } from '@/kid/server';
import {
  askForChange,
  chooseAndBuild,
  createWorld,
  getWorld,
  retry,
  roundsOf,
  saveCardMove,
  type CardMove,
} from '@/worlds/worlds';

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};

const back = (id: string, query = ''): never => {
  revalidatePath(`/worlds/${id}`);
  redirect(`/worlds/${id}${query}`);
};

async function ownWorld(form: FormData) {
  const kid = await requireKid();
  const db = await getDb();
  const world = await getWorld(db, kid, text(form, 'worldId'));
  if (!world) redirect('/worlds');
  return { kid, db, world };
}

export async function newWorldAction() {
  const kid = await requireKid();
  const world = await createWorld(await getDb(), kid);
  redirect(`/worlds/${world.id}`);
}

export async function worldCardAction(form: FormData) {
  const { kid, db, world } = await ownWorld(form);
  if (world.status !== 'cards') back(world.id);
  const step = text(form, 'step') as WorldStepId;
  const kind = text(form, 'action');
  if (kind !== 'done' && !worldStepsFor(kid.age).includes(step)) back(world.id);
  const move: CardMove | undefined =
    kind === 'tap'
      ? { kind, step, card: text(form, 'card') }
      : kind === 'surprise'
        ? { kind, step }
        : kind === 'text' && text(form, 'text').trim()
          ? { kind, step, text: text(form, 'text').trim() }
          : kind === 'done'
            ? { kind }
            : undefined;
  if (move) await saveCardMove(db, kid, world, move);
  back(world.id);
}

export async function pictureAction(form: FormData) {
  const { kid, db, world } = await ownWorld(form);
  if (world.status !== 'pictures') back(world.id);
  const choose = text(form, 'choose');
  const change = text(form, 'change').trim().slice(0, PICTURE_CHANGE_MAX);
  if (choose) await chooseAndBuild(db, kid, world, choose);
  else if (change && canAskForChange(roundsOf(world))) await askForChange(db, kid, world, change);
  back(world.id);
}

export async function retryWorldAction(form: FormData) {
  const { kid, db, world } = await ownWorld(form);
  if (world.status === 'failed') await retry(db, kid, world);
  back(world.id);
}
