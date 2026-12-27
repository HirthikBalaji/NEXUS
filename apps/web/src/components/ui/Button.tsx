import React from 'react';
import { Slot } from '@radix-ui/react-slot';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive' | 'outline';
  size?: 'xs' | 'sm' | 'md' | 'icon';
  asChild?: boolean;
}

const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-[var(--accent)] text-[var(--accent-foreground)] hover:opacity-92 shadow-[var(--shadow-subtle)]',
  secondary:
    'bg-[var(--muted)] text-[var(--foreground)] hover:bg-[var(--border)]',
  outline:
    'border border-[var(--border)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--hover-bg)]',
  ghost:
    'bg-transparent text-[var(--foreground)] hover:bg-[var(--hover-bg)]',
  destructive:
    'bg-[var(--destructive)] text-white hover:opacity-90',
};

const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
  xs: 'h-6 px-2 text-[11.5px] rounded-[6px] gap-1',
  sm: 'h-7 px-2.5 text-[12.5px] rounded-[7px] gap-1.5',
  md: 'h-8 px-3 text-[13px] rounded-[8px] gap-2',
  icon: 'h-7 w-7 rounded-[7px] justify-center',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className = '', variant = 'ghost', size = 'sm', asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={`inline-flex items-center font-medium transition-colors duration-100 disabled:pointer-events-none disabled:opacity-45 select-none whitespace-nowrap ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
