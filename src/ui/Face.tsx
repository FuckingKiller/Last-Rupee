import { game } from '../game/game';
import { useUI } from '../game/store';
import type { SpeakerId } from '../game/story';

/** A portrait taken from the live 3D model, so a new haircut shows here too. */
export function Face({ id, className = '' }: { id: SpeakerId; className?: string }) {
  useUI((s) => s.rev);
  return (
    <div className={`relative overflow-hidden bg-ink ${className}`}>
      <img src={game.mug(id)} alt="" className="absolute inset-0 h-full w-full object-cover object-[50%_20%]" />
    </div>
  );
}
