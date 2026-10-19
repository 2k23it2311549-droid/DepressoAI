import React, { useRef, useState } from 'react';
import { UploadCloud, Image as ImageIcon, X, Sparkles } from 'lucide-react';

interface ImageUploaderProps {
  onImageSelected: (dataUrl: string) => void;
  selectedImage: string | null;
  onClear: () => void;
  onUseDemoImage?: () => void;
}

export const ImageUploader: React.FC<ImageUploaderProps> = ({
  onImageSelected,
  selectedImage,
  onClear,
  onUseDemoImage,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        onImageSelected(event.target.result as string);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  return (
    <div className="w-full">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {selectedImage ? (
        <div className="relative rounded-2xl overflow-hidden border border-slate-700 bg-slate-900/60 shadow-xl group">
          <img
            src={selectedImage}
            alt="Preview for analysis"
            className="w-full max-h-80 object-contain mx-auto"
          />
          <button
            onClick={onClear}
            className="absolute top-3 right-3 p-2 bg-slate-900/80 hover:bg-rose-900/80 text-slate-300 hover:text-white rounded-xl backdrop-blur-md border border-slate-700 transition-colors"
            title="Remove image"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
            dragOver
              ? 'border-teal-400 bg-teal-500/10'
              : 'border-slate-700/80 hover:border-slate-500 bg-slate-900/30 hover:bg-slate-900/50'
          }`}
        >
          <div className="w-12 h-12 rounded-xl bg-violet-500/10 border border-violet-500/20 text-violet-400 mx-auto flex items-center justify-center mb-3">
            <UploadCloud className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-medium text-slate-200 mb-1">
            Upload face photo or snapshot
          </h4>
          <p className="text-xs text-slate-400 max-w-xs mx-auto mb-3">
            Drag and drop an image here, or click to browse from your device.
          </p>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-800 text-xs text-slate-300 border border-slate-700">
            <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
            Supports JPG, PNG, WEBP (Max 5MB)
          </div>

          {onUseDemoImage && (
            <div className="mt-4 pt-4 border-t border-slate-800/80">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onUseDemoImage();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 border border-violet-500/30 text-xs font-medium transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                Try Sample Face Portrait (Instant)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
