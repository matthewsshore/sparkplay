'use server';
/** The owners' actions on the company agents: decide approvals, make the brief now. */
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { agentStore, makeBrief } from '@/admin/agents';
import { requireAdmin } from '@/admin/server';
import { getDb } from '@/db/client';
import { appSpend } from '@/spend/spend';

const back = (query = '') => {
  revalidatePath('/admin/agents');
  redirect(`/admin/agents${query}`);
};

export async function decideApprovalAction(form: FormData) {
  const admin = await requireAdmin();
  const id = form.get('id');
  const decision = form.get('decision');
  if (typeof id !== 'string' || (decision !== 'approved' && decision !== 'declined'))
    return back('?error=That+decision+was+not+understood');
  try {
    agentStore().decide(id, decision, admin.email);
  } catch (error) {
    return back(`?error=${encodeURIComponent((error as Error).message)}`);
  }
  back();
}

export async function makeBriefAction() {
  await requireAdmin();
  const now = new Date();
  makeBrief(
    undefined,
    undefined,
    now,
    undefined,
    await appSpend(await getDb(), now.toISOString().slice(0, 7)),
  );
  back('#brief');
}
