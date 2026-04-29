/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Search, 
  Trash2, 
  Download, 
  Copy, 
  Sparkles, 
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  ListRestart
} from 'lucide-react';
import { GoogleGenAI, Type } from "@google/genai";

interface ExtractedResult {
  id: string;
  url: string;
  slug: string;
  brand: string;
  method: 'fast' | 'ai';
  confidence?: number;
}

export default function App() {
  const ai = useMemo(() => new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY }), []);
  const [urlInput, setUrlInput] = useState('');
  const [results, setResults] = useState<ExtractedResult[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Extract slug from URL
  const getSlug = (url: string) => {
    try {
      const urlObj = new URL(url);
      const pathSegments = urlObj.pathname.split('/').filter(s => s !== '');
      return pathSegments[pathSegments.length - 1] || "";
    } catch (e) {
      return "";
    }
  };

  // Fast string-based extraction
  const handleFastExtract = () => {
    const lines = urlInput.split('\n').map(l => l.trim()).filter(l => l);
    if (lines.length === 0) return;

    const newResults: ExtractedResult[] = lines.map(url => {
      const slug = getSlug(url);
      let brand = slug.split('-')[0];
      brand = brand.charAt(0).toUpperCase() + brand.slice(1);
      
      return {
        id: Math.random().toString(36).substr(2, 9),
        url,
        slug,
        brand: brand || "Unknown",
        method: 'fast'
      };
    });

    setResults(prev => [...newResults, ...prev]);
    setUrlInput('');
  };

  // AI-based extraction using Gemini
  const handleAIExtract = async () => {
    const lines = urlInput.split('\n').map(l => l.trim()).filter(l => l);
    if (lines.length === 0) return;

    setIsProcessing(true);
    setStatusMsg('Gemini is analyzing slugs...');

    try {
      // Process in batches if there are many URLs
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Extract the e-commerce brand name from the following product URL slugs. 
        Slugs:
        ${lines.map(url => getSlug(url)).join('\n')}
        
        Return a JSON array of objects with "slug" and "brand" properties.`,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                slug: { type: Type.STRING },
                brand: { type: Type.STRING },
              },
              required: ["slug", "brand"]
            }
          }
        }
      });

      const extracted = JSON.parse(response.text || '[]');
      
      const newResults: ExtractedResult[] = lines.map(url => {
        const slug = getSlug(url);
        const aiMatch = extracted.find((item: any) => item.slug === slug);
        
        return {
          id: Math.random().toString(36).substr(2, 9),
          url,
          slug,
          brand: aiMatch?.brand || "Unknown",
          method: 'ai'
        };
      });

      setResults(prev => [...newResults, ...prev]);
      setUrlInput('');
      setStatusMsg('AI Extraction Complete!');
    } catch (error) {
      console.error("AI Extraction failed:", error);
      setStatusMsg('AI extraction failed. Falling back to fast mode.');
      handleFastExtract();
    } finally {
      setIsProcessing(false);
      setTimeout(() => setStatusMsg(''), 3000);
    }
  };

  const clearResults = () => setResults([]);

  const copyToClipboard = () => {
    const text = results.map(r => `${r.brand}\t${r.url}`).join('\n');
    navigator.clipboard.writeText(text);
    setStatusMsg('Results copied to clipboard!');
    setTimeout(() => setStatusMsg(''), 2000);
  };

  const exportCSV = () => {
    const headers = ["Brand", "Slug", "URL", "Method"];
    const rows = results.map(r => [r.brand, r.slug, r.url, r.method]);
    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('hidden', '');
    a.setAttribute('href', url);
    a.setAttribute('download', 'extracted_brands.csv');
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="min-h-screen bg-bg flex flex-col selection:bg-accent-custom/10">
      {/* Header */}
      <header className="h-20 bg-surface border-b border-border-custom px-4 md:px-12 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-primary-custom rounded-lg flex items-center justify-center text-white font-bold text-lg">
            B
          </div>
          <h1 className="text-xl font-bold tracking-tight text-primary-custom">
            BrandExtractor <span className="font-medium text-text-muted">AI</span>
          </h1>
        </div>
        
        <div className="hidden md:flex gap-6 text-sm font-medium">
          <span className="text-primary-custom border-b-2 border-primary-custom h-20 flex items-center">Parser</span>
          <span className="text-text-muted h-20 flex items-center cursor-not-allowed">History</span>
          <span className="text-text-muted h-20 flex items-center cursor-not-allowed">Settings</span>
        </div>
      </header>

      {/* Main Layout */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-[420px_1fr] gap-8 md:gap-12 p-4 md:p-12 overflow-hidden items-start">
        {/* Input Panel */}
        <section className="flex flex-col gap-6">
          <div className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-primary-custom">Source URLs</span>
            <span className="text-[11px] text-text-muted">Paste list of e-commerce product URLs (one per line)</span>
          </div>

          <div className="relative group">
            <textarea
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://shop.com/collections/chairs/products/eames-lounge-chair..."
              className="w-full h-[400px] bg-surface rounded-2xl border-[1.5px] border-border-custom p-5 font-mono text-[13px] leading-relaxed resize-none transition-all focus:border-accent-custom outline-none placeholder:text-slate-200 shadow-sm"
            />
            <div className="absolute top-4 right-4 flex items-center gap-1.5 px-2 py-1 bg-slate-50 border border-border-custom rounded-md text-[10px] font-bold text-text-muted opacity-0 group-focus-within:opacity-100 transition-opacity">
              {urlInput.split('\n').filter(l => l.trim()).length} URLs
            </div>
          </div>

          <div className="flex flex-col gap-3">
            <button
              onClick={handleAIExtract}
              disabled={!urlInput.trim() || isProcessing}
              className="w-full bg-primary-custom text-white py-4 rounded-xl font-semibold text-[14px] transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center gap-2 shadow-lg shadow-primary-custom/5"
            >
              <Sparkles size={18} className={isProcessing ? "animate-pulse" : ""} />
              {isProcessing ? 'Thinking...' : 'Extract Brands Now'}
            </button>
            
            <button
              onClick={handleFastExtract}
              disabled={!urlInput.trim() || isProcessing}
              className="w-full bg-white border border-border-custom text-text-main py-4 rounded-xl font-semibold text-[14px] transition-all hover:bg-slate-50 active:scale-[0.98] disabled:opacity-30 disabled:pointer-events-none"
            >
              Fast Parser (Fallback)
            </button>
          </div>

          <AnimatePresence>
            {statusMsg && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`p-4 rounded-xl text-sm font-medium border flex items-center gap-3 ${
                  statusMsg.includes('failed') 
                  ? 'bg-red-50 text-red-700 border-red-100' 
                  : 'bg-accent-custom/5 text-accent-custom border-accent-custom/10'
                }`}
              >
                {statusMsg.includes('failed') ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
                {statusMsg}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Results Panel */}
        <section className="bg-surface border border-border-custom rounded-[24px] shadow-sm flex flex-col overflow-hidden h-full max-h-[calc(100vh-12rem)] min-h-[600px]">
          <div className="px-8 py-6 border-b border-border-custom flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-[16px] text-primary-custom">Extracted Results</span>
              {results.length > 0 && (
                <span className="bg-slate-100 px-2.5 py-1 rounded-full text-[11px] font-bold text-text-muted">
                  {results.length} Items Found
                </span>
              )}
            </div>
            
            <div className="flex gap-2">
              {results.length > 0 && (
                <>
                  <button onClick={copyToClipboard} className="p-2 text-text-muted hover:text-accent-custom transition-colors" title="Copy results">
                    <Copy size={16} />
                  </button>
                  <button onClick={exportCSV} className="p-2 text-text-muted hover:text-accent-custom transition-colors" title="Download CSV">
                    <Download size={16} />
                  </button>
                  <div className="w-[1px] bg-border-custom mx-1" />
                  <button onClick={clearResults} className="p-2 text-text-muted hover:text-red-500 transition-colors" title="Clear all">
                    <Trash2 size={16} />
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-auto">
            {results.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center p-12 text-center">
                <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-6 border border-border-custom">
                  <Search size={24} className="text-slate-300" />
                </div>
                <h3 className="text-[16px] font-semibold text-primary-custom mb-2">No data extracted</h3>
                <p className="text-sm text-text-muted max-w-[240px]">
                  Paste your product URLs and choose an extraction method to begin.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-surface z-10 border-b border-border-custom">
                  <tr>
                    <th className="px-8 py-4 text-[11px] uppercase tracking-widest text-text-muted font-bold">Product Slug</th>
                    <th className="px-8 py-4 text-[11px] uppercase tracking-widest text-text-muted font-bold">Detected Brand</th>
                    <th className="px-8 py-4 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-custom">
                  <AnimatePresence initial={false}>
                    {results.map((result) => (
                      <motion.tr 
                        key={result.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="group hover:bg-slate-50/50 transition-colors"
                      >
                        <td className="px-8 py-5">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[13px] font-mono text-text-muted truncate max-w-[300px]" title={result.slug}>
                              {result.slug}
                            </span>
                            <span className="text-[10px] text-slate-300 truncate max-w-[300px]">
                              {result.url}
                            </span>
                          </div>
                        </td>
                        <td className="px-8 py-5">
                          <div className="flex items-center gap-2">
                            <span className="bg-[#EFF6FF] text-[#1E40AF] px-3 py-1.5 rounded-lg font-semibold text-[12px]">
                              {result.brand}
                            </span>
                            {result.method === 'ai' && (
                              <Sparkles size={11} className="text-accent-custom" />
                            )}
                          </div>
                        </td>
                        <td className="px-8 py-5 text-right">
                          <a 
                            href={result.url} 
                            target="_blank" 
                            rel="noreferrer" 
                            className="inline-flex p-2 rounded-lg text-slate-300 hover:text-primary-custom transition-all"
                          >
                            <ExternalLink size={14} />
                          </a>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}

