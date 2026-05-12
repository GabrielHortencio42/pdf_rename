/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useCallback } from 'react';
import { FileUploader } from './components/FileUploader';
import { ResultCard } from './components/ResultCard';
import { processPdf, RenamingResult } from './services/geminiService';
import { PDFDocument } from 'pdf-lib';
import { AlertCircle, History, Info, ChevronRight, FileCheck, Archive, Package } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from './lib/utils';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

export default function App() {
  const [results, setResults] = useState<{ res: RenamingResult; file: File }[]>([]);
  const [history, setHistory] = useState<RenamingResult[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);

  const handleFilesSelected = async (files: File[]) => {
    if (isProcessing || files.length === 0) return;
    
    const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB limit for Gemini
    const MAX_FILES = 30; // Increased slightly as requested by typical batch users

    if (files.length > MAX_FILES) {
      setError(`Limite de lote excedido. Por favor, envie no máximo ${MAX_FILES} arquivos por vez (atualmente ${files.length}).`);
      return;
    }

    const largeFiles = files.filter(f => f.size > MAX_FILE_SIZE);
    if (largeFiles.length > 0) {
      setError(`Alguns arquivos excedem o limite de 25MB (Ex: ${largeFiles[0].name}). Por favor, reduza o tamanho do PDF.`);
      return;
    }

    setError(null);
    setIsProcessing(true);
    setProgress({ current: 0, total: files.length });

    // Internal helper for small delays to let the browser breath/UI update
    const breathe = () => new Promise(resolve => setTimeout(resolve, 100));

    try {
      console.log(`[Batch] Iniciando processamento de ${files.length} arquivos.`);
      
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        console.log(`[Batch] Preparando ${i+1}/${files.length}: ${file.name}`);
        setProgress({ current: i + 1, total: files.length });
        
        // Let the UI breathe before heavy work
        await breathe();

        try {
          // Optimized file reading
          const base64Data = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const res = reader.result as string;
              if (!res) return reject(new Error("Falha na leitura do arquivo."));
              resolve(res.split(',')[1]);
            };
            reader.onerror = () => reject(new Error(`Erro ao ler o arquivo ${file.name}`));
            reader.readAsDataURL(file);
          });

          console.log(`[Batch] Solicitando análise da IA para: ${file.name}`);
          const extracted = await processPdf(base64Data, file.name);
          
          if (extracted.length === 0) {
            const noDocFound: RenamingResult = {
              originalName: file.name,
              newName: `S/ID - ${file.name}`,
              prefix: 'ERRO',
              code: 'N/A',
              training: 'NÃO IDENTIFICADO',
              collaborator: 'A IA não identificou este documento no padrão V23.',
              date: '00.00.00'
            };
            setResults(prev => [...prev, { res: noDocFound, file }]);
          } else {
            const mapped = extracted.map(ext => ({ res: ext, file }));
            setResults(prev => [...prev, ...mapped]);
            setHistory(prev => [...extracted, ...prev].slice(0, 50));
          }
        } catch (fileErr: any) {
          console.error(`[Batch Error] Falha no arquivo ${file.name}:`, fileErr);
          const errorMsg = fileErr.message || 'Erro de processamento individual';
          
          setResults(prev => [...prev, { 
            res: {
              originalName: file.name,
              newName: `ERRO - ${file.name}`,
              prefix: 'ERRO',
              code: 'ERRO',
              training: 'ERRO',
              collaborator: `Falha: ${errorMsg}`,
              date: '00.00.00'
            }, 
            file 
          }]);
        }
        
        // Small cooldown between requests to avoid rate limits 
        // and keep UI responsive
        if (i < files.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 800));
        }
      }
    } catch (err: any) {
      console.error('[Batch Critical Error]', err);
      setError(`Erro crítico no lote: ${err.message || 'Ocorreu um problema inesperado.'}`);
    } finally {
      setIsProcessing(false);
      setProgress({ current: 0, total: 0 });
    }
  };

  const [downloadingItems, setDownloadingItems] = useState<Set<string>>(new Set());

  const handleDownload = async (result: RenamingResult, file: File, index: number) => {
    const downloadKey = `${result.newName}-${index}`;
    setDownloadingItems(prev => new Set(prev).add(downloadKey));
    
    try {
      console.log(`[Download] Iniciando: ${result.newName}`);
      let blob: Blob;
      
      if (result.pageRange) {
        console.log(`[Download] Desmembrando páginas: ${result.pageRange[0]}-${result.pageRange[1]}`);
        const existingPdfBytes = await file.arrayBuffer();
        const pdfDoc = await PDFDocument.load(existingPdfBytes);
        const subPdf = await PDFDocument.create();

        const [start, end] = result.pageRange;
        const pageIndices = [];
        for (let i = start - 1; i < end; i++) {
          pageIndices.push(i);
        }

        const copiedPages = await subPdf.copyPages(pdfDoc, pageIndices);
        copiedPages.forEach((page) => subPdf.addPage(page));

        const pdfBytes = await subPdf.save();
        blob = new Blob([pdfBytes], { type: 'application/pdf' });
      } else {
        blob = file;
      }

      // Remove redundant .pdf if AI included it, and sanitize filename
      const baseName = result.newName.replace(/\.pdf$/i, '').replace(/[/\\?%*:|"<>]/g, '-');
      const safeName = `${baseName}.pdf`;
      
      console.log(`[Download] Executando saveAs para: ${safeName}`);
      saveAs(blob, safeName);
      console.log(`[Download] Concluído para: ${safeName}`);
    } catch (err: any) {
      console.error('Erro ao baixar:', err);
      const isLarge = file.size > 10 * 1024 * 1024;
      alert(`Erro no download: ${err.message || 'Erro desconhecido'}. ${isLarge ? 'Este arquivo é grande, tente o download individual se o ZIP falhar.' : 'Tente novamente ou use outro navegador.'}`);
    } finally {
      setDownloadingItems(prev => {
        const next = new Set(prev);
        next.delete(downloadKey);
        return next;
      });
    }
  };

  const handleDownloadAll = async () => {
    if (results.length === 0) return;
    setIsZipping(true);

    try {
      const zip = new JSZip();
      
      for (const item of results) {
        const { res, file } = item;
        let fileData: Uint8Array | Blob;

        if (res.pageRange) {
          const existingPdfBytes = await file.arrayBuffer();
          const pdfDoc = await PDFDocument.load(existingPdfBytes);
          const subPdf = await PDFDocument.create();
          const [start, end] = res.pageRange;
          const pageIndices = [];
          for (let i = start - 1; i < end; i++) pageIndices.push(i);
          const copiedPages = await subPdf.copyPages(pdfDoc, pageIndices);
          copiedPages.forEach((page) => subPdf.addPage(page));
          fileData = await subPdf.save();
        } else {
          fileData = file;
        }

        zip.file(`${res.newName}.pdf`, fileData);
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const timestamp = new Date().getTime();
      saveAs(zipBlob, `PCP_ENGENHARIA_LOTE_${timestamp}.zip`);
    } catch (err) {
      console.error('Erro ao gerar ZIP:', err);
      alert('Erro ao gerar o arquivo compactado.');
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div className="min-h-screen pb-20 selection:bg-ink selection:text-white">
      {/* Header */}
      <header className="border-b border-ink bg-white p-6 sticky top-0 z-50 shadow-sm">
        <div className="max-w-6xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 border-2 border-ink flex items-center justify-center bg-white shadow-[2px_2px_0px_0px_rgba(20,20,20,1)]">
              <FileCheck size={24} className="text-ink" />
            </div>
            <div>
              <h1 className="text-xl font-black uppercase tracking-tighter leading-none">PCP RENAMER</h1>
              <p className="text-[10px] font-mono uppercase opacity-50">Versão 23 Dynamic (Revisado)</p>
            </div>
          </div>
          <div className="hidden md:flex gap-6 text-[11px] font-mono uppercase font-bold">
            <div className="flex items-center gap-1">
              <span className={cn("w-1.5 h-1.5 rounded-full", isProcessing ? "bg-amber-500 animate-pulse" : "bg-green-500")} />
              {isProcessing ? `Processando ${progress.current}/${progress.total}` : "System Online"}
            </div>
            <div className="opacity-40">Padronização Automática</div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 pt-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Left Side: Upload & Results */}
          <div className="lg:col-span-7">
            <section className="mb-12">
              <div className="flex items-center gap-2 mb-6 uppercase tracking-widest text-xs font-bold opacity-60">
                <ChevronRight size={14} className="text-ink" />
                Input de Lote (Múltiplos PDFs)
              </div>
              <FileUploader onFilesSelected={handleFilesSelected} isProcessing={isProcessing} />
              
              {isProcessing && (
                <div className="mt-4 w-full bg-white border border-ink p-1 h-3 relative overflow-hidden">
                   <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${(progress.current / progress.total) * 100}%` }}
                    className="h-full bg-ink"
                   />
                </div>
              )}
            </section>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="bg-red-50 border border-red-200 p-4 mb-8 flex items-start gap-3"
                >
                  <AlertCircle className="text-red-500 shrink-0" size={20} />
                  <p className="text-sm text-red-700">{error}</p>
                </motion.div>
              )}
            </AnimatePresence>

            <section>
              <AnimatePresence mode="wait">
                {results.length > 0 ? (
                  <motion.div
                    key="results"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    <div className="flex items-center justify-between mb-6">
                      <div className="flex items-center gap-2 uppercase tracking-widest text-xs font-bold opacity-60">
                        <ChevronRight size={14} className="text-ink" />
                        Resultados do Lote ({results.length})
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => setResults([])}
                          className="flex items-center gap-2 px-4 py-2 border border-ink text-xs font-bold uppercase transition-all hover:bg-zinc-100 active:translate-y-[1px]"
                        >
                          Limpar
                        </button>
                        <button
                          id="download-all-zip"
                          onClick={handleDownloadAll}
                          disabled={isZipping}
                          className={cn(
                            "flex items-center gap-2 px-4 py-2 border border-ink text-xs font-black uppercase transition-all shadow-[4px_4px_0px_0px_rgba(20,20,20,1)] hover:bg-ink hover:text-white active:shadow-none active:translate-x-[1px] active:translate-y-[1px]",
                            isZipping && "opacity-50 cursor-not-allowed"
                          )}
                        >
                          {isZipping ? <div className="w-3 h-3 border-2 border-current border-t-transparent animate-spin rounded-full" /> : <Package size={14} />}
                          {isZipping ? 'Gerando ZIP...' : 'Baixar Tudo (ZIP)'}
                        </button>
                      </div>
                    </div>
                    {results.map((item, i) => (
                      <ResultCard 
                        key={`${item.res.newName}-${i}`} 
                        result={item.res} 
                        isSplit={!!item.res.pageRange}
                        onDownload={() => handleDownload(item.res, item.file, i)} 
                        isLoading={downloadingItems.has(`${item.res.newName}-${i}`)}
                        index={i}
                      />
                    ))}
                  </motion.div>
                ) : !isProcessing && (
                  <motion.div
                    key="empty"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="border border-dashed border-ink/20 p-12 text-center opacity-40 bg-zinc-50"
                  >
                    <Info size={32} className="mx-auto mb-4" />
                    <p className="font-mono text-sm">Aguardando arquivos para processamento...</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          </div>

          {/* Right Side: Instructions & History */}
          <div className="lg:col-span-5">
            <aside className="sticky top-28">
              <div className="bg-white border border-ink p-6 mb-8 shadow-[4px_4px_0px_0px_rgba(20,20,20,1)]">
                <div className="flex items-center gap-2 mb-4">
                  <Info size={16} className="text-ink" />
                  <h2 className="font-bold uppercase text-sm tracking-tight">O Padrão V23</h2>
                </div>
                <div className="space-y-3">
                  <p className="text-xs leading-relaxed opacity-70">
                    O sistema utiliza IA para extrair dados baseada EXCLUSIVAMENTE no conteúdo interno, seguindo o rigoroso padrão V23 revisado.
                  </p>
                  <ul className="text-[10px] font-mono space-y-1 opacity-60">
                    <li>• ListPres vs Cert: Rigorosamente diferenciados</li>
                    <li>• Códigos padronizados com hífen (Ex: PRO-123)</li>
                    <li>• Nome: 1º nome + Abr. 1º Sobrenome (2-3 Letras.)</li>
                    <li>• Data Curta: DD.MM.YY</li>
                    <li>• Limites: Máx 20 arquivos / 25MB cada</li>
                  </ul>
                </div>
              </div>

              {history.length > 0 && (
                <div className="bg-zinc-100 border border-ink/10 p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <History size={16} className="text-ink opacity-40" />
                    <h2 className="font-bold uppercase text-xs tracking-tight opacity-40">Histórico Recente</h2>
                  </div>
                  <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                    {history.map((item, i) => (
                      <div key={i} className="text-[10px] font-mono border-b border-ink/10 pb-2 last:border-0 hover:bg-zinc-200 transition-colors cursor-default p-1">
                        <p className="font-bold opacity-80 mb-1">{item.newName}</p>
                        <p className="opacity-40 italic">{item.originalName}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </div>
        </div>
      </main>

      {/* Footer Branding */}
      <footer className="mt-20 border-t border-ink/10 py-12 px-6 bg-zinc-50">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6 opacity-40">
          <p className="text-[10px] font-mono tracking-tighter">
            PROPRIEDADE DA PCP ENGENHARIA © 2026 - TODOS OS DIREITOS RESERVADOS
          </p>
          <div className="flex gap-4">
            <span className="text-[10px] font-mono uppercase">Protocolo: Extraction v23.REVISADO</span>
            <span className="text-[10px] font-mono uppercase">AI Node: PCP.ENG.04</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
