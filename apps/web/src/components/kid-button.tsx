import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from './icon';

export type KidButtonVariant = 'spark' | 'sky' | 'outline' | 'skyOutline' | 'quiet';
export type KidButtonSize = 'small' | 'normal' | 'large';

const VARIANTS: Record<KidButtonVariant, string> = {
  spark: 'bg-spark text-on-spark hover:brightness-105',
  sky: 'bg-sky text-on-sky hover:brightness-105',
  outline: 'border border-line bg-transparent text-ink hover:bg-surface',
  skyOutline: 'border-[1.5px] border-sky bg-transparent text-sky-soft hover:bg-chip',
  quiet: 'bg-surface-raised text-ink hover:bg-line',
};

const SIZES: Record<KidButtonSize, string> = {
  small: 'min-h-target-sm px-4 text-sm font-semibold gap-2',
  normal: 'min-h-[3.25rem] px-5 text-[15px] font-semibold gap-2',
  large: 'min-h-target px-6 font-display text-lg font-bold gap-3',
};

export const BASE =
  'inline-flex min-w-target-sm items-center justify-center rounded-button transition active:scale-[0.98] disabled:opacity-50';

export interface KidButtonProps {
  /** Always shown: icons never stand alone. */
  label: string;
  icon?: IconName;
  variant?: KidButtonVariant;
  size?: KidButtonSize;
  /** Full width (the mocks' stacked actions). */
  wide?: boolean;
  className?: string;
}

/** A labelled button or link (44px+ tall; main actions 56px), styled as in the mocks. */
export function KidButton(
  props: KidButtonProps & ({ href: string } | { onClick?: () => void; type?: 'button' | 'submit' }),
) {
  const size = props.size ?? 'normal';
  const className = [
    BASE,
    VARIANTS[props.variant ?? 'spark'],
    SIZES[size],
    props.wide ? 'w-full' : '',
    props.className ?? '',
  ].join(' ');
  const content: ReactNode = (
    <>
      {props.icon && <Icon name={props.icon} className={size === 'large' ? 'size-6' : 'size-5'} />}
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
