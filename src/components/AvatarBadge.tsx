import { Crown } from 'lucide-react';
import { getAvatarById } from '../data/avatars';

interface AvatarBadgeProps {
  avatarId: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isHost?: boolean;
  disconnected?: boolean;
}

const SIZE_CLASSES = {
  sm: 'w-8 h-8 text-base',
  md: 'w-11 h-11 text-xl',
  lg: 'w-14 h-14 text-2xl',
  xl: 'w-20 h-20 text-4xl',
};

export function AvatarBadge({
  avatarId,
  size = 'md',
  isHost = false,
  disconnected = false,
}: AvatarBadgeProps) {
  const avatar = getAvatarById(avatarId);

  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`${SIZE_CLASSES[size]} rounded-2xl bg-gradient-to-br ${avatar.bg} ring-2 ${avatar.ring} flex items-center justify-center shadow-lg transition-opacity ${
          disconnected ? 'opacity-40 grayscale' : ''
        }`}
        title={avatar.name}
      >
        <span role="img" aria-label={avatar.name}>
          {avatar.emoji}
        </span>
      </div>
      {isHost && (
        <span
          className="absolute -top-1.5 -right-1.5 bg-amber-400 text-slate-950 rounded-full p-0.5 shadow-md"
          title="Host da sala"
        >
          <Crown className="w-3 h-3" />
        </span>
      )}
    </div>
  );
}
