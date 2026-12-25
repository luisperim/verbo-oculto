export interface AvatarOption {
  id: string;
  name: string;
  emoji: string;
  bg: string;
  ring: string;
}

export const AVATARS: AvatarOption[] = [
  { id: 'coruja', name: 'Coruja Sábia', emoji: '🦉', bg: 'from-amber-500/25 to-orange-600/25', ring: 'ring-amber-400' },
  { id: 'raposa', name: 'Raposa Astuta', emoji: '🦊', bg: 'from-orange-500/25 to-rose-600/25', ring: 'ring-orange-400' },
  { id: 'polvo', name: 'Polvo Erudito', emoji: '🐙', bg: 'from-purple-500/25 to-pink-600/25', ring: 'ring-purple-400' },
  { id: 'gato', name: 'Gato Poeta', emoji: '🐱', bg: 'from-yellow-500/25 to-amber-600/25', ring: 'ring-yellow-400' },
  { id: 'lobo', name: 'Lobo Místico', emoji: '🐺', bg: 'from-slate-400/25 to-indigo-600/25', ring: 'ring-indigo-400' },
  { id: 'sapo', name: 'Sapo Filósofo', emoji: '🐸', bg: 'from-emerald-500/25 to-teal-600/25', ring: 'ring-emerald-400' },
  { id: 'dragao', name: 'Dragão Antigo', emoji: '🐉', bg: 'from-red-500/25 to-amber-600/25', ring: 'ring-red-400' },
  { id: 'unicornio', name: 'Unicórnio', emoji: '🦄', bg: 'from-pink-500/25 to-violet-600/25', ring: 'ring-pink-400' },
  { id: 'pinguim', name: 'Pinguim Nobre', emoji: '🐧', bg: 'from-sky-500/25 to-blue-600/25', ring: 'ring-sky-400' },
  { id: 'abelha', name: 'Abelha Rainha', emoji: '🐝', bg: 'from-amber-400/25 to-yellow-600/25', ring: 'ring-yellow-300' },
  { id: 'alien', name: 'Viajante', emoji: '👾', bg: 'from-violet-500/25 to-cyan-600/25', ring: 'ring-cyan-400' },
  { id: 'robo', name: 'Autômato', emoji: '🤖', bg: 'from-cyan-500/25 to-slate-600/25', ring: 'ring-teal-400' },
];

export function getAvatarById(id: string): AvatarOption {
  return AVATARS.find((a) => a.id === id) ?? AVATARS[0];
}
