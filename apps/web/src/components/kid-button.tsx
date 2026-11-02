import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from './icon';

export type KidButtonVariant = 'spark' | 'sky' | 'quiet';
export type KidButtonSize = 'normal' | 'large';

const VARIANTS: Record<KidButtonVariant, string> = {
  spark: 'bg-spark text-on-spark hover:brightness-110',
  sky: 'bg-sky text-on-sky hover:brightness-110',
  quiet: 'bg-surface-raised text-ink hover:bg-surface',
};

const SIZES: Record<KidButtonSize, string> = {
  normal: 'min-h-target px-5 text-lg',
  large: 'min-h-target-lg px-7 text-xl',
};

export const BASE =
  'inline-flex min-w-target items-center justify-center gap-3 rounded-button font-display font-semibold transition active:scale-95 disabled:opacity-50';

interface Common {
  /** Always shown: icons never stand alone. */
  label: string;
  icon: IconName;
  variant?: KidButtonVariant;
  size?: KidButtonSize;
}

/** A big, labelled button or link with an icon; at least 56px tall and wide. */
export function KidButton(
  props: Common & ({ href: string } | { onClick?: () => void; type?: 'button' | 'submit' }),
) {
  const className = `${BASE} ${VARIANTS[props.variant ?? 'spark']} ${SIZES[props.size ?? 'normal']}`;
  const content: ReactNode = (
    <>
      <Icon name={props.icon} />
      <span>{props.label}</span>
    </>
  );
  if ('href' in props)
    return (
      <Link href={props.href} className={className}>
        {content}
      </Link>
    );
  return (
    <button type={props.type ?? 'button'} onClick={props.onClick} className={className}>
      {content}
    </button>
  );
}
