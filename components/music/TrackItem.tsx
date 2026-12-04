'use client';

import { Track, usePlayerStore } from '@/lib/music/store';
import { MoreHorizontal, Trash2 } from 'lucide-react';
import Image from 'next/image';
import { getHighResImage } from '@/lib/utils';
import { MarqueeText } from './MarqueeText';

export function TrackItem({ track, queue, onRemove }: { track: Track; queue?: Track[]; onRemove?: (track: Track) => void }) {
  const playTrack = usePlayerStore((state) => state.playTrack);
  const currentTrack = usePlayerStore((state) => state.currentTrack);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const setActiveMenuTrack = usePlayerStore((state) => state.setActiveMenuTrack);
  const isCurrent = currentTrack?.videoId === track.videoId;

  const thumbnail = getHighResImage(track.thumbnails?.[track.thumbnails.length - 1]?.url, 200);
  const artistName = Array.isArray(track.artist) ? track.artist.map(a => a.name).join(', ') : track.artist?.name || 'Unknown Artist';

  return (
    <div
      className="flex items-center p-3 hover:bg-white/5 rounded-xl cursor-pointer group transition-colors"
      onClick={() => playTrack(track, queue)}
    >
      <div className="relative w-12 h-12 rounded-md overflow-hidden shrink-0">
        <Image unoptimized src={thumbnail} alt={track.name} fill sizes="48px" className="object-cover" />
        {isCurrent && isPlaying && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
            <div className="flex gap-0.5 items-end h-3">
              <div className="w-1 bg-[#1DB954] animate-[bounce_1s_infinite_0ms]" />
              <div className="w-1 bg-[#1DB954] animate-[bounce_1s_infinite_200ms]" />
              <div className="w-1 bg-[#1DB954] animate-[bounce_1s_infinite_400ms]" />
            </div>
          </div>
        )}
      </div>
      <div className="ml-4 flex-1 min-w-0 border-b border-white/5 pb-3 group-hover:border-transparent transition-colors">
        <MarqueeText text={track.name} className={`font-medium ${isCurrent ? 'text-[#1DB954]' : 'text-white'}`} />
        <MarqueeText text={artistName} className="text-sm text-[#A9A7B8] mt-0.5" />
      </div>
      <div className="flex items-center">
        {onRemove && (
          <button 
            className="p-2 text-white/50 hover:text-red-500 transition-colors"
            onClick={(e) => {
              e.stopPropagation();
              onRemove(track);
            }}
          >
            <Trash2 className="w-5 h-5" />
          </button>
        )}
        
      </div>
    </div>
  );
}
