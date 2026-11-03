'use server';
/** Server actions for sign-in, consent and kid profiles. Errors come back as `?error=`. */
import { redirect } from 'next/navigation';
import { getAuth } from '@/auth/server';
import { getDb } from '@/db/client';
import { getBuildRunner } from '@/builds';
import { addKid, recordConsent, removeKid } from '@/family/family';
import { decideLaunch, setApproveLaunches } from '@/family/parent-view';
import { decideAllowanceRequest } from '@/kid/allowances';

const text = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};
const fail = (path: string, error: string): never =>
  redirect(`${path}?error=${encodeURIComponent(error)}`);

export async function signInAction(form: FormData) {
  const auth = await getAuth();
  try {
    await auth.signIn({ email: text(form, 'email'), displayName: text(form, 'displayName') });
  } catch (error) {
    fail('/parent', (error as Error).message);
  }
  redirect('/parent');
}

export async function signOutAction() {
  (await getAuth()).signOut();
  redirect('/');
}

export async function consentAction(form: FormData) {
  const parent = await (await getAuth()).parent();
  if (!parent) redirect('/parent');
  if (form.get('consent') !== 'yes') fail('/parent', 'Please tick the box to continue.');
  await recordConsent(await getDb(), parent.id);
  redirect('/parent');
}

export async function addKidAction(form: FormData) {
  const parent = await (await getAuth()).parent();
  if (!parent) redirect('/parent');
  const result = await addKid(await getDb(), parent.id, {
    name: text(form, 'name'),
    age: text(form, 'age'),
  });
  if (result.error) fail('/parent/kids', result.error);
  redirect('/parent/kids');
}

export async function removeKidAction(form: FormData) {
  const auth = await getAuth();
  const parent = await auth.parent();
  if (!parent) redirect('/parent');
  const kidId = text(form, 'kidId');
  const playing = await auth.kid();
  await removeKid(await getDb(), parent.id, kidId);
  if (playing?.id === kidId) auth.clearKid();
  redirect('/parent/kids');
}

export async function pickKidAction(form: FormData) {
  await (await getAuth()).pickKid(text(form, 'kidId'));
  redirect('/');
}

export async function switchPlayerAction() {
  (await getAuth()).clearKid();
  redirect('/');
}

export async function setApprovalAction(form: FormData) {
  const parent = await (await getAuth()).parent();
  if (!parent) redirect('/parent');
  await setApproveLaunches(await getDb(), parent.id, form.get('approve') === 'on');
  redirect('/parent');
}

export async function decideLaunchAction(form: FormData) {
  const parent = await (await getAuth()).parent();
  if (!parent) redirect('/parent');
  const result = await decideLaunch(
    await getDb(),
    await getBuildRunner(),
    parent.id,
    text(form, 'gameId'),
    text(form, 'decision') === 'approve',
  );
  if (result.error) fail('/parent', result.error);
  redirect('/parent');
}

export async function decideAllowanceAction(form: FormData) {
  const parent = await (await getAuth()).parent();
  if (!parent) redirect('/parent');
  const result = await decideAllowanceRequest(
    await getDb(),
    parent.id,
    text(form, 'requestId'),
    text(form, 'decision') === 'grant',
  );
  if (result.error) fail('/parent', result.error);
  redirect('/parent');
}
