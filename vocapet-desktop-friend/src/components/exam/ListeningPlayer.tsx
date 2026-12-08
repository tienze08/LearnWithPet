import { useMemo } from "react";
import { Headphones } from "lucide-react";
import { AudioPlayer } from "@/components/audio/AudioPlayer";
import { useAudioPlayer } from "@/hooks/use-audio-player";
import type { ExamQuestion } from "@/types/exam";

type Audio = NonNullable<ExamQuestion["audio"]>;

/** The listening area of a question. Only a real file is ever played: no synthesized stand-in. */
export function ListeningPlayer({ audio }: { audio?: Audio }) {
  return (
    <section aria-label="Phần nghe" className="rounded-2xl bg-lilac p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Headphones aria-hidden className="h-4 w-4 text-lilac-ink" /> Phần nghe
      </p>
      {audio ? (
        <Player audio={audio} />
      ) : (
        <p role="status" className="mt-1 text-sm">
          Chưa có file âm thanh cho câu này.
        </p>
      )}
    </section>
  );
}

function Player({ audio }: { audio: Audio }) {
  const segments = useMemo(
    () => [{ text: "", src: audio.src, duration: audio.durationSeconds }],
    [audio.src, audio.durationSeconds],
  );
  const { player, state } = useAudioPlayer(segments);
  return <AudioPlayer player={player} state={state} source="file" />;
}
