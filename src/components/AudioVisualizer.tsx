import React, { useEffect, useRef } from 'react';

interface AudioVisualizerProps {
  analyserNode?: AnalyserNode | null;
  isRecording?: boolean;
  isSpeaking?: boolean;
  volumeLevel?: number; // 0-100
  barCount?: number;
}

export const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  analyserNode,
  isRecording = false,
  isSpeaking = false,
  volumeLevel = 0,
  barCount = 32,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationRef = useRef<number | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let phase = 0;

    const drawRoundedBar = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(x, y, w, h, r);
      } else {
        ctx.rect(x, y, w, h);
      }
      ctx.fill();
    };

    const render = () => {
      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const barWidth = Math.max(2, (width / barCount) - 3);
      const gap = 3;

      if (isRecording && analyserNode) {
        // Real-time audio frequency visualization from microphone
        const bufferLength = analyserNode.frequencyBinCount;
        const dataArray = new Uint8Array(bufferLength);
        analyserNode.getByteFrequencyData(dataArray);

        for (let i = 0; i < barCount; i++) {
          const index = Math.floor((i / barCount) * (bufferLength / 2));
          const value = dataArray[index] || 0;
          const percent = value / 255;
          const barHeight = Math.max(4, percent * (height - 8));

          const x = i * (barWidth + gap);
          const y = (height - barHeight) / 2;

          // Vibrant tri-color gradient from neon rose to violet and teal
          const grad = ctx.createLinearGradient(0, y, 0, y + barHeight);
          grad.addColorStop(0, '#f43f5e'); // rose-500
          grad.addColorStop(0.5, '#a855f7'); // violet-500
          grad.addColorStop(1, '#2dd4bf'); // teal-400

          ctx.fillStyle = grad;
          drawRoundedBar(x, y, barWidth, barHeight, 3);
        }
      } else if (isSpeaking) {
        // AI Voice Spoken Response animated sine/pulsing waves
        phase += 0.08;
        for (let i = 0; i < barCount; i++) {
          const wave = Math.sin(phase + i * 0.35) * 0.5 + 0.5;
          const energy = 0.35 + wave * 0.65;
          const barHeight = Math.max(6, energy * (height - 12));

          const x = i * (barWidth + gap);
          const y = (height - barHeight) / 2;

          const grad = ctx.createLinearGradient(0, y, 0, y + barHeight);
          grad.addColorStop(0, '#38bdf8'); // sky-400
          grad.addColorStop(0.5, '#c084fc'); // purple-400
          grad.addColorStop(1, '#34d399'); // emerald-400

          ctx.fillStyle = grad;
          drawRoundedBar(x, y, barWidth, barHeight, 4);
        }
      } else if (isRecording) {
        // Fallback recording visualizer when analyserNode is unavailable
        phase += 0.12;
        const baseAmp = Math.max(0.2, volumeLevel / 100);
        for (let i = 0; i < barCount; i++) {
          const wave = Math.sin(phase + i * 0.4) * 0.5 + 0.5;
          const barHeight = Math.max(4, wave * baseAmp * (height - 8));

          const x = i * (barWidth + gap);
          const y = (height - barHeight) / 2;

          const grad = ctx.createLinearGradient(0, y, 0, y + barHeight);
          grad.addColorStop(0, '#f43f5e');
          grad.addColorStop(1, '#a855f7');
          ctx.fillStyle = grad;
          drawRoundedBar(x, y, barWidth, barHeight, 3);
        }
      } else {
        // Idle gentle breathing baseline with ambient aurora gradient
        phase += 0.03;
        for (let i = 0; i < barCount; i++) {
          const wave = Math.sin(phase + i * 0.2) * 0.5 + 0.5;
          const barHeight = 4 + wave * 5;

          const x = i * (barWidth + gap);
          const y = (height - barHeight) / 2;

          const grad = ctx.createLinearGradient(0, y, 0, y + barHeight);
          grad.addColorStop(0, 'rgba(129, 140, 248, 0.6)');
          grad.addColorStop(1, 'rgba(45, 212, 191, 0.4)');
          ctx.fillStyle = grad;
          drawRoundedBar(x, y, barWidth, barHeight, 2);
        }
      }

      animationRef.current = requestAnimationFrame(render);
    };

    render();

    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [analyserNode, isRecording, isSpeaking, volumeLevel, barCount]);

  return (
    <div className="w-full flex items-center justify-center">
      <canvas
        ref={canvasRef}
        width={360}
        height={56}
        className="w-full max-w-sm h-14 object-contain"
      />
    </div>
  );
};
