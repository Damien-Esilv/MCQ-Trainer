import { ASSETS, type AppIconName } from '../../assets/assets.registry';

interface AppIconProps {
  name: AppIconName;
  size?: number;
  className?: string;
  filled?: boolean;
}

export function AppIcon({ name, size = 16, className, filled = false }: AppIconProps) {
  const spec = ASSETS.icons[name];
  return (
    <svg
      width={size}
      height={size}
      viewBox={spec.viewBox}
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {spec.paths.map((d, idx) => (
        <path key={idx} d={d} />
      ))}
    </svg>
  );
}
