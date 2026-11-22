'use client';
/**
 * A submit button that says what's happening while its form is sent ("Pixel is thinking…"),
 * for steps that take a few seconds, like the Game Director reading the plan.
 */
import { useFormStatus } from 'react-dom';
import { BASE } from './kid-button';
import { Icon, type IconName } from './icon';

export function PendingButton(props: {
  label: string;
  pendingLabel: string;
  icon?: IconName;
  variant?: 'spark' | 'choice';
}) {
  const { pending } = useFormStatus();
  const style =
    props.variant === 'choice'
      ? 'min-h-target-sm w-full border-[1.5px] border-sky px-4 text-[17px] font-semibold text-sky-soft hover:bg-chip'
      : 'min-h-target w-full gap-3 bg-spark px-6 font-display text-lg font-bold text-on-spark hover:brightness-105';
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={`${BASE} ${style}`}>
      {props.icon && !pending && <Icon name={props.icon} className="size-6" />}
      <span>{pending ? props.pendingLabel : props.label}</span>
    </button>
  );
}
