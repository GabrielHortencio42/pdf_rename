import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, X } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface FileUploaderProps {
  onFilesSelected: (files: File[]) => void;
  isProcessing: boolean;
}

export function FileUploader({ onFilesSelected, isProcessing }: FileUploaderProps) {
  const onDrop = useCallback((acceptedFiles: File[]) => {
    onFilesSelected(acceptedFiles);
  }, [onFilesSelected]);

  const { getRootProps, getInputProps, isDragActive, acceptedFiles, fileRejections } = useDropzone({
    accept: { 'application/pdf': ['.pdf'] },
    disabled: isProcessing,
    onDrop,
  });

  return (
    <div className="w-full max-w-2xl mx-auto">
      <div
        {...getRootProps()}
        className={cn(
          "relative overflow-hidden border-2 border-dashed transition-all duration-300 p-12 flex flex-col items-center justify-center cursor-pointer",
          isDragActive ? "border-ink bg-ink/5" : "border-ink/20 hover:border-ink/50",
          isProcessing && "opacity-50 cursor-not-allowed"
        )}
      >
        <input {...getInputProps()} />
        
        <AnimatePresence mode="wait">
          {isProcessing ? (
            <motion.div
              key="processing"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex flex-col items-center gap-4"
            >
              <div className="relative w-16 h-16 border border-ink flex items-center justify-center">
                <div className="scan-overlay" />
                <FileText className="w-8 h-8" />
              </div>
              <p className="font-mono text-sm uppercase tracking-widest animate-pulse">
                Processando Documento...
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="idle"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="flex flex-col items-center gap-4 text-center"
            >
              <div className="w-16 h-16 border border-ink flex items-center justify-center bg-white shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
                <Upload className="w-8 h-8" />
              </div>
              <div>
                <p className="font-bold text-lg">Arraste seu PDF aqui</p>
                <p className="text-sm opacity-60">ou clique para selecionar arquivos</p>
              </div>
              <div className="mt-4 px-4 py-2 border border-ink bg-ink text-white text-xs font-mono uppercase tracking-tighter">
                PADRÃO V23 (REVISADO) PCP ENGENHARIA
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {acceptedFiles.length > 0 && !isProcessing && (
          <div className="mt-8 w-full border-t border-ink/10 pt-4">
            <p className="text-xs font-mono uppercase opacity-40 mb-2">Arquivos selecionados:</p>
            {acceptedFiles.map((file) => (
              <div key={file.name} className="flex items-center gap-2 text-sm font-mono p-2 bg-white/50 border border-ink/10 mb-1">
                <FileText size={14} />
                <span className="truncate flex-1">{file.name}</span>
                <span className="text-[10px] opacity-40">{(file.size / 1024 / 1024).toFixed(2)}MB</span>
              </div>
            ))}
          </div>
        )}

        {fileRejections.length > 0 && (
          <div className="mt-4 text-red-600 text-xs font-mono">
            * Apenas arquivos PDF são aceitos.
          </div>
        )}
      </div>
    </div>
  );
}
