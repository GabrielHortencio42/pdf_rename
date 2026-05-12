import { Copy, Check, Hash, Calendar, User, FileText, Split, Download, AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { RenamingResult } from '@/src/services/geminiService';
import { motion } from 'motion/react';
import { cn } from '@/src/lib/utils';

interface ResultCardProps {
  result: RenamingResult;
  onDownload: () => void;
  isSplit?: boolean;
  isLoading?: boolean;
  index: number;
}

export function ResultCard({ result, onDownload, isSplit, isLoading, index }: ResultCardProps) {
  const [copied, setCopied] = useState(false);
  const isError = result.prefix === 'ERRO';

  const copyToClipboard = () => {
    navigator.clipboard.writeText(result.newName);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const fields = [
    { label: 'Prefixo', value: result.prefix || 'N/A', icon: Hash },
    { label: 'Código', value: result.code, icon: FileText },
    { label: 'Revisão', value: result.revision || 'N/A', icon: Hash },
    { label: 'Treinamento', value: result.training, icon: FileText },
    { label: 'Colaborador', value: result.collaborator, icon: User },
    { label: 'Data', value: result.date, icon: Calendar },
  ];

  if (isError) {
    return (
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        className="bg-red-50 border-2 border-red-500 p-6 mb-4 shadow-[8px_8px_0px_0px_rgba(239,68,68,1)] relative overflow-hidden"
      >
        <div className="flex items-center gap-3 mb-4 text-red-600">
           <AlertCircle size={24} />
           <h3 className="font-black uppercase tracking-tighter">Erro no Processamento</h3>
        </div>
        <p className="font-mono text-sm mb-4 text-red-700">
          Não foi possível processar o arquivo: <span className="font-bold underline">{result.originalName}</span>
        </p>
        <div className="bg-white/50 border border-red-200 p-3 mb-4 rounded">
          <p className="text-xs font-mono font-bold text-red-800">DETALHE: {result.collaborator}</p>
        </div>
        <p className="text-[10px] uppercase font-mono opacity-60 text-red-700">
          Dica: Verifique se o PDF não está corrompido ou protegido por senha.
        </p>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      className="bg-white border border-ink p-6 mb-4 shadow-[8px_8px_0px_0px_rgba(20,20,20,1)] relative overflow-hidden"
    >
      <div className="flex flex-col md:flex-row justify-between items-start gap-4 mb-6">
        <div className="flex-1 min-w-0 w-full">
          <p className="text-[10px] font-mono uppercase opacity-40 mb-1">Nome Sugerido (V23):</p>
          <div className="bg-ink/5 p-3 border border-dashed border-ink/20 group relative">
            <h3 className="font-mono text-sm md:text-lg font-bold break-all pr-12">
              {result.newName.replace(/\.pdf$/i, '')}.pdf
            </h3>
            <button
              id={`copy-${result.newName}-${index}`}
              onClick={copyToClipboard}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 hover:bg-ink hover:text-white transition-colors"
              title="Copiar nome"
            >
              {copied ? <Check size={18} /> : <Copy size={18} />}
            </button>
          </div>
        </div>
        
        <div className="flex items-center gap-3 w-full md:w-auto">
          {result.pageRange && (
            <div className="px-2 py-1 bg-ink text-white text-[10px] font-mono uppercase">
              Pgs: {result.pageRange[0]}-{result.pageRange[1]}
            </div>
          )}
          <button
            id={`download-${result.newName}-${index}`}
            onClick={(e) => {
              e.preventDefault();
              onDownload();
            }}
            disabled={isLoading}
            className={cn(
              "flex-1 md:flex-none flex items-center justify-center gap-2 px-4 py-2 bg-ink text-white text-xs font-bold hover:bg-zinc-800 transition-all shadow-[4px_4px_0px_0px_rgba(0,0,0,0.2)] active:shadow-none active:translate-x-[1px] active:translate-y-[1px]",
              isLoading && "opacity-70 cursor-wait"
            )}
          >
            {isLoading ? (
              <div className="w-3 h-3 border-2 border-white border-t-transparent animate-spin rounded-full" />
            ) : (
              isSplit ? <Split size={14} /> : <Download size={14} />
            )}
            {isLoading ? 'PROCESSANDO...' : (isSplit ? 'DESMEMBRAR' : 'BAIXAR')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 border-t border-ink/10 pt-4">
        {fields.map((field) => (
          <div key={field.label} className="flex flex-col">
            <div className="flex items-center gap-1 opacity-40 mb-1">
              <field.icon size={10} />
              <span className="text-[10px] font-mono uppercase font-bold">{field.label}</span>
            </div>
            <p className="font-mono text-xs truncate" title={field.value}>
              {field.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 pt-4 border-t border-ink/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
           <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
           <span className="text-[10px] font-mono uppercase opacity-60">Validação IA Concluída</span>
        </div>
        <p className="text-[10px] font-mono opacity-40">Original: {result.originalName}</p>
      </div>
    </motion.div>
  );
}
