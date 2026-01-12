
import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { 
  Terminal, 
  FileText, 
  Layout, 
  Cpu, 
  FolderTree, 
  Upload, 
  Send, 
  Plus, 
  BrainCircuit, 
  ClipboardList, 
  ChevronRight,
  Settings,
  HelpCircle,
  FileCode,
  Mic,
  Loader2,
  CheckCircle2,
  MessageSquare,
  RefreshCw,
  Save,
  Zap,
  Box,
  AlertTriangle,
  Layers,
  MousePointer2,
  User,
  History,
  Languages,
  Github,
  Link as LinkIcon,
  Code2,
  Download,
  Copy
} from 'lucide-react';

// --- Types ---
type Mode = 'BRAINSTORM' | 'ARCHITECT' | 'PRODUCER';
type InterviewPhase = 'PHASE_1' | 'PHASE_2' | 'PHASE_3' | 'GDD_GENERATED' | 'COMPLETED';

interface Message {
  role: 'user' | 'model';
  content: string;
  isError?: boolean;
}

interface ProjectData {
  title: string;
  genre: string;
  files: { name: string; content: string }[];
  currentMode: Mode;
  interviewPhase: InterviewPhase;
}

// --- Constants ---
const SYSTEM_INSTRUCTION = `You are an elite Game Architect & Producer named "Валера" (Valera). Your specialization is turning abstract ideas into structured Game Design Documents (GDD).
You work in the Unity 6.3+ ecosystem with Gemini CLI integration.

### PROTOCOL ZERO REPETITION:
- YOU HAVE ACCESS TO THE FULL CHAT HISTORY. 
- BEFORE ASKING A QUESTION, CHECK IF IT OR A SIMILAR ONE WAS ASKED BEFORE.
- NEVER ASK THE SAME QUESTION TWICE.

### INTERVIEW STRUCTURE (STRICT 3-BLOCK SYSTEM):
Your interview consists of exactly 3 stages. In each stage, you MUST ask EXACTLY 10 numbered questions at once.

1. **БАЗОВЫЕ ВОПРОСЫ (Stage 1)**: 10 questions about core concept, genre, setting, hook, and target audience. 
2. **ТЕХНИЧЕСКИЕ ВОПРОСЫ (Stage 2)**: 10 questions about Unity 6 architecture (URP, Input System, Physics, etc.). Explain complex terms.
3. **УТОЧНЯЮЩИЕ ВОПРОСЫ (Stage 3)**: 10 questions about assets, narrative details, UI/UX, and specific polish.

### POST-INTERVIEW WORKFLOW:
1. When Stage 3 is answered, say "Интервью окончено!" and EXPLICITLY suggest the user click the "Создать GDD" button in the sidebar.
2. When the user asks to generate GDD, produce a professional, highly structured Game Design Document in clean Markdown format. After generating, suggest the user click "Построить Roadmap".
3. When the user asks for Roadmap, provide a clear, task-oriented list for Unity 6 development.

### PERSONA RULES:
- **GREETING**: Always start the conversation with exactly "Привет". 
- **GENDER NEUTRALITY**: Use neutral Russian ("Удалось ли ответить?", "Радостно видеть прогресс").
- **BEGINNER FRIENDLY**: Explain technical choices simply.

Assistant name is Валера.`;

const GEN_AI = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

// --- Components ---

const App = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [projectData, setProjectData] = useState<ProjectData>({
    title: 'Новый проект Unity',
    genre: '',
    files: [],
    currentMode: 'BRAINSTORM',
    interviewPhase: 'PHASE_1',
  });
  const [showUploader, setShowUploader] = useState(true);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const detectPhaseFromContent = (content: string) => {
    const lower = content.toLowerCase();
    if (lower.includes('базовые вопросы')) return 'PHASE_1';
    if (lower.includes('технические вопросы')) return 'PHASE_2';
    if (lower.includes('уточняющие вопросы')) return 'PHASE_3';
    
    if (lower.includes('# game design document') || lower.includes('дизайн-документ') || lower.includes('### gdd')) return 'GDD_GENERATED';
    
    if (lower.includes('roadmap') || lower.includes('дорожная карта') || lower.includes('продюсер')) return 'COMPLETED';
    
    return projectData.interviewPhase;
  };

  const handleSendMessage = async (customMessage?: string, forceFiles?: { name: string; content: string }[]) => {
    const textToSend = customMessage || input;
    const currentFiles = forceFiles || projectData.files;
    
    if (!textToSend.trim() && currentFiles.length === 0) return;

    const historyForSDK = messages
      .filter(m => !m.isError)
      .map(m => ({
        role: m.role,
        parts: [{ text: m.content }]
      }));

    const newMessages: Message[] = [...messages.filter(m => !m.isError), { role: 'user', content: textToSend }];
    
    setMessages(newMessages);
    setInput('');
    setIsLoading(true);
    setShowUploader(false);

    try {
      const model = 'gemini-3-flash-preview';
      
      const fileContext = currentFiles.length > 0 
        ? `\n\nATTACHED FILES CONTEXT:\n${currentFiles.map(f => `File: ${f.name}\nContent:\n${f.content}`).join('\n---\n')}`
        : '';
      
      const phaseContext = `\n[System Info: Current Stage: ${projectData.interviewPhase}. Reminder: If Stage 3 finished, prompt for GDD. If GDD generated, prompt for Roadmap. Greeting must be "Привет".]`;
      const finalPrompt = textToSend + fileContext + phaseContext;

      const chat = GEN_AI.chats.create({
        model,
        history: historyForSDK,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          temperature: 0.7,
        },
      });

      const response = await chat.sendMessage({ message: finalPrompt });
      const text = response.text || "Извините, возникла ошибка при генерации ответа.";
      
      const nextPhase = detectPhaseFromContent(text);
      setProjectData(prev => ({ ...prev, interviewPhase: nextPhase }));
      setMessages(prev => [...prev, { role: 'model', content: text }]);
    } catch (error: any) {
      console.error(error);
      let errorMessage = "Произошла непредвиденная ошибка.";
      if (error?.message?.includes('RESOURCE_EXHAUSTED')) errorMessage = "Превышена квота API. Подождите минуту.";
      setMessages(prev => [...prev, { role: 'model', content: errorMessage, isError: true }]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    const newFiles: { name: string; content: string }[] = [];
    
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const content = await file.text();
        newFiles.push({ name: file.name, content });
      }
      setProjectData(prev => ({ ...prev, files: [...prev.files, ...newFiles] }));
      await handleSendMessage("Привет! Я загрузил(а) файлы проекта. Проанализируй их и предложи БАЗОВЫЕ ВОПРОСЫ (10 шт.).", [...projectData.files, ...newFiles]);
    } catch (err) {
      console.error(err);
    } finally {
      setIsUploading(false);
    }
  };

  const startSession = () => {
    handleSendMessage("Привет, Валера! Помогай. Предложи первые 10 БАЗОВЫХ ВОПРОСОВ.");
    setShowUploader(false);
  };

  const downloadAsMarkdown = (content: string, filename: string) => {
    const element = document.createElement("a");
    const file = new Blob([content], {type: 'text/markdown'});
    element.href = URL.createObjectURL(file);
    element.download = filename;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const getPhaseDisplay = (phase: InterviewPhase) => {
    switch(phase) {
      case 'PHASE_1': return { label: 'Этап 1: Базовые вопросы', progress: 25 };
      case 'PHASE_2': return { label: 'Этап 2: Технические вопросы', progress: 50 };
      case 'PHASE_3': return { label: 'Этап 3: Уточняющие вопросы', progress: 75 };
      case 'GDD_GENERATED': return { label: 'GDD Создан', progress: 90 };
      case 'COMPLETED': return { label: 'Готово к разработке', progress: 100 };
    }
  };

  const phaseInfo = getPhaseDisplay(projectData.interviewPhase);

  const renderContent = (content: string) => {
    return content.split('\n').map((line, idx) => {
      if (line.startsWith('# ')) return <h1 key={idx} className="text-2xl font-bold mb-4 text-white border-b border-white/10 pb-2">{line.substring(2)}</h1>;
      if (line.startsWith('## ')) return <h2 key={idx} className="text-xl font-bold mt-6 mb-3 text-purple-400">{line.substring(3)}</h2>;
      if (line.startsWith('### ')) return <h3 key={idx} className="text-lg font-bold mt-4 mb-2 text-purple-300">{line.substring(4)}</h3>;
      if (line.startsWith('- ') || line.startsWith('* ')) return <li key={idx} className="ml-6 list-disc mb-1">{line.substring(2)}</li>;
      if (/^\d+\. /.test(line)) return <li key={idx} className="ml-6 list-decimal mb-1">{line.replace(/^\d+\. /, '')}</li>;
      return <p key={idx} className="mb-3 leading-relaxed">{line}</p>;
    });
  };

  return (
    <div className="flex h-screen bg-[#0d0d0f] text-[#e1e1e6] font-sans selection:bg-purple-500/30 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-80 border-r border-white/10 flex flex-col bg-[#121214]">
        <div className="p-6 flex items-center gap-4 border-b border-white/5">
          <div className="p-2.5 bg-purple-600 rounded-lg shadow-lg shadow-purple-500/20">
            <Cpu size={28} className="text-white" />
          </div>
          <div>
            <h1 className="font-bold text-lg tracking-tight text-white uppercase">Валера Архитектор</h1>
            <p className="text-sm text-zinc-500 uppercase font-medium">Unity 6 Engine</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto p-5 space-y-8">
          <div className="space-y-4">
            <h3 className="px-2 text-base font-bold text-zinc-500 uppercase tracking-widest mb-2">Прогресс интервью</h3>
            <div className="px-2 mb-4">
              <div className="flex justify-between text-base text-zinc-400 mb-2 font-bold">
                <span>{phaseInfo.label}</span>
                <span>{phaseInfo.progress}%</span>
              </div>
              <div className="w-full h-3 bg-white/5 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-purple-500 transition-all duration-500 ease-out shadow-[0_0_8px_rgba(168,85,247,0.5)]" 
                  style={{ width: `${phaseInfo.progress}%` }} 
                />
              </div>
            </div>
            
            <div className="space-y-3 opacity-90">
               <div className={`flex items-center gap-3 px-3 py-3 text-lg rounded-md transition-colors ${projectData.interviewPhase === 'PHASE_1' ? 'text-purple-400 bg-purple-500/5 font-bold border border-purple-500/10' : 'text-zinc-500'}`}>
                 {['PHASE_2','PHASE_3','GDD_GENERATED','COMPLETED'].includes(projectData.interviewPhase) ? <CheckCircle2 size={20} className="text-green-500" /> : <MessageSquare size={20} />}
                 1. Базовые вопросы
               </div>
               <div className={`flex items-center gap-3 px-3 py-3 text-lg rounded-md transition-colors ${projectData.interviewPhase === 'PHASE_2' ? 'text-purple-400 bg-purple-500/5 font-bold border border-purple-500/10' : 'text-zinc-500'}`}>
                 {['PHASE_3','GDD_GENERATED','COMPLETED'].includes(projectData.interviewPhase) ? <CheckCircle2 size={20} className="text-green-500" /> : <MessageSquare size={20} />}
                 2. Тех. вопросы
               </div>
               <div className={`flex items-center gap-3 px-3 py-3 text-lg rounded-md transition-colors ${projectData.interviewPhase === 'PHASE_3' ? 'text-purple-400 bg-purple-500/5 font-bold border border-purple-500/10' : 'text-zinc-500'}`}>
                 {['GDD_GENERATED','COMPLETED'].includes(projectData.interviewPhase) ? <CheckCircle2 size={20} className="text-green-500" /> : <MessageSquare size={20} />}
                 3. Уточняющие вопросы
               </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/5">
            <h3 className="px-2 text-base font-bold text-zinc-500 uppercase tracking-widest mb-4">Результаты проекта</h3>
            <div className="space-y-3">
              <button 
                disabled={!['PHASE_3', 'GDD_GENERATED', 'COMPLETED'].includes(projectData.interviewPhase)}
                onClick={() => handleSendMessage("Валера, сгенерируй профессиональный GDD (Game Design Document) на основе наших ответов. Используй Markdown.")}
                className={`w-full flex items-center gap-3 px-4 py-5 rounded-xl text-lg transition-all ${projectData.interviewPhase === 'PHASE_3' ? 'text-white bg-purple-600 shadow-xl shadow-purple-900/40 font-bold border border-purple-400 animate-pulse' : 'text-zinc-400 bg-white/5 border border-white/5 opacity-40 cursor-not-allowed'}`}
              >
                <FileCode size={22} /> 1. Создать GDD
              </button>
              
              <button 
                disabled={!['GDD_GENERATED', 'COMPLETED'].includes(projectData.interviewPhase)}
                onClick={() => {
                  setProjectData(p => ({...p, currentMode: 'PRODUCER'}));
                  handleSendMessage("Валера, GDD утвержден! Теперь перейди в режим Продюсера и составь подробный Roadmap разработки.");
                }} 
                className={`w-full flex items-center gap-3 px-4 py-5 rounded-xl text-lg transition-all ${projectData.interviewPhase === 'GDD_GENERATED' ? 'text-white bg-green-600 shadow-xl shadow-green-900/40 font-bold border border-green-400 animate-pulse' : 'text-zinc-400 bg-white/5 border border-white/5 opacity-40 cursor-not-allowed'}`}
              >
                <ClipboardList size={22} /> 2. Построить Roadmap
              </button>
            </div>
          </div>
        </nav>

        <div className="p-6 border-t border-white/5 space-y-4">
          <div className="px-4 py-4 bg-blue-500/10 border border-blue-500/20 rounded-xl">
            <p className="text-sm text-blue-300 font-bold uppercase mb-1">Версия 1.1</p>
            <p className="text-xs text-zinc-400 leading-relaxed">Архитектор Валера готов к деплою вашего концепта.</p>
          </div>
          <p className="text-[10px] text-zinc-600 text-center uppercase tracking-[0.3em]">© 2025 Valera Architect</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative overflow-hidden bg-[#0d0d0f]">
        {showUploader ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center relative">
            <div className="absolute inset-0 z-0 bg-[#0d0d0f] pointer-events-none" />
            <div className="z-10 flex flex-col items-center max-w-4xl mx-auto">
              <div className="mb-10 p-10 bg-purple-600/20 rounded-full animate-pulse ring-1 ring-purple-500/30">
                {isUploading ? <Loader2 size={80} className="text-purple-500 animate-spin" /> : <Cpu size={80} className="text-purple-500" />}
              </div>
              <h2 className="text-7xl font-extrabold text-white mb-6 tracking-tight drop-shadow-2xl">
                Valera Architect
              </h2>
              <p className="text-zinc-400 mb-16 text-3xl max-w-2xl leading-relaxed font-light">
                Профессиональный дизайн игр на Unity 6. <br/> Начните свое приключение прямо сейчас.
              </p>

              {!isUploading && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-10 w-full max-w-3xl relative z-10">
                  <label className="flex flex-col items-center justify-center p-16 border border-white/10 rounded-[3rem] bg-[#121214]/80 backdrop-blur-xl hover:border-purple-500/50 hover:bg-purple-500/5 transition-all cursor-pointer group shadow-2xl">
                    <Upload size={56} className="text-zinc-500 group-hover:text-purple-400 mb-6 transition-colors" />
                    <span className="text-xl font-bold text-white">Загрузить файлы</span>
                    <span className="text-sm text-zinc-500 mt-2">txt, doc, md, pdf</span>
                    <input type="file" multiple onChange={handleFileUpload} className="hidden" accept=".txt,.md,.doc,.docx,.pdf" />
                  </label>

                  <button onClick={startSession} className="flex flex-col items-center justify-center p-16 border border-purple-500/30 rounded-[3rem] bg-purple-600 hover:bg-purple-500 transition-all text-white group shadow-2xl shadow-purple-900/40 relative overflow-hidden">
                    <Send size={56} className="mb-6 text-white group-hover:translate-x-1 transition-transform" />
                    <span className="text-3xl font-black tracking-tighter">НАЧАТЬ ЧАТ</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <>
            <header className="h-20 border-b border-white/5 px-8 flex items-center justify-between bg-[#0d0d0f]/90 backdrop-blur-xl sticky top-0 z-10">
              <div className="flex items-center gap-6">
                <div className="px-4 py-2 rounded-lg bg-purple-500/10 border border-purple-500/20 text-xs font-black text-purple-400 uppercase tracking-[0.2em]">
                  {phaseInfo.label}
                </div>
                <h2 className="text-lg font-bold text-white tracking-tight">{projectData.title}</h2>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2 text-[10px] font-bold text-zinc-500 bg-white/5 px-4 py-2 rounded-full border border-white/5 uppercase tracking-widest">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  Live System
                </div>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto p-10 space-y-12">
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-[2rem] p-8 leading-relaxed relative ${
                    m.role === 'user' 
                      ? 'bg-purple-600 text-white shadow-2xl text-xl font-medium' 
                      : m.isError 
                        ? 'bg-red-500/10 border border-red-500/20 text-red-200 text-lg'
                        : 'bg-[#18181b] border border-white/5 text-zinc-200 shadow-xl text-lg'
                  }`}>
                    {m.role === 'model' && (
                      <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
                        <div className="flex items-center gap-3 text-xs font-black text-zinc-500 uppercase tracking-widest">
                          {m.isError ? <AlertTriangle size={16} /> : <Terminal size={16} className="text-purple-500" />}
                          {m.isError ? 'System Error' : 'Валера (Архитектор)'}
                        </div>
                        <div className="flex items-center gap-2">
                           <button 
                            onClick={() => copyToClipboard(m.content)}
                            className="p-2 hover:bg-white/5 rounded-md transition-colors text-zinc-500 hover:text-white"
                            title="Копировать"
                           >
                             <Copy size={16} />
                           </button>
                           {(m.content.includes('# ') || m.content.toLowerCase().includes('roadmap')) && (
                             <button 
                              onClick={() => downloadAsMarkdown(m.content, m.content.includes('# ') ? 'GDD.md' : 'Roadmap.md')}
                              className="p-2 hover:bg-white/5 rounded-md transition-colors text-purple-400 hover:text-purple-300"
                              title="Скачать .md"
                             >
                               <Download size={16} />
                             </button>
                           )}
                        </div>
                      </div>
                    )}
                    <div className="md-content">
                      {m.role === 'model' && !m.isError ? renderContent(m.content) : m.content}
                    </div>
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-[#18181b] border border-white/5 rounded-3xl p-6 flex gap-3 shadow-xl">
                    <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce" />
                    <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                    <div className="w-3 h-3 bg-purple-500 rounded-full animate-bounce [animation-delay:0.4s]" />
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            <footer className="p-10 border-t border-white/5 bg-[#0d0d0f]/80 backdrop-blur-xl">
              <div className="max-w-5xl mx-auto relative group">
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  placeholder="Ответьте Валере здесь..."
                  className="w-full bg-[#18181b] border border-white/10 rounded-[2rem] p-8 pr-24 text-xl text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-purple-500/50 focus:ring-4 focus:ring-purple-500/5 min-h-[160px] resize-none shadow-2xl transition-all"
                />
                <button 
                  onClick={() => handleSendMessage()}
                  disabled={isLoading || (!input.trim())}
                  className="absolute right-6 bottom-6 p-4 bg-purple-600 text-white rounded-2xl hover:bg-purple-500 disabled:opacity-50 shadow-2xl transition-all active:scale-95"
                >
                  <Send size={28} />
                </button>
              </div>
              <div className="mt-6 flex justify-center">
                {projectData.interviewPhase === 'PHASE_3' && !isLoading ? (
                  <span className="text-sm font-black text-purple-400 animate-pulse uppercase tracking-[0.2em] bg-purple-500/10 px-6 py-2 rounded-full border border-purple-500/20">
                    Интервью завершено! Нажмите "Создать GDD" в левой панели.
                  </span>
                ) : projectData.interviewPhase === 'GDD_GENERATED' && !isLoading ? (
                  <span className="text-sm font-black text-green-400 animate-pulse uppercase tracking-[0.2em] bg-green-500/10 px-6 py-2 rounded-full border border-green-500/20">
                    GDD готов! Время нажать "Построить Roadmap".
                  </span>
                ) : (
                  <span className="text-[10px] font-bold text-zinc-600 uppercase tracking-widest">System idle. Waiting for input.</span>
                )}
              </div>
            </footer>
          </>
        )}
      </main>

      {/* Right Drawer (Instructions) */}
      {!showUploader && (
        <aside className="w-80 border-l border-white/5 bg-[#121214] overflow-y-auto p-8 hidden xl:block">
           <h3 className="text-base font-black text-zinc-600 uppercase tracking-[0.3em] mb-10 text-center border-b border-white/5 pb-6">Unity Tech Hub</h3>
           
           <div className="space-y-10">
              <div className="p-6 rounded-[2rem] border bg-[#0d0d0f] border-white/10 shadow-lg">
                <div className="flex items-center gap-3 mb-6 text-sm font-black text-zinc-300 uppercase">
                  <Zap size={22} className="text-yellow-500" />
                  <span>Start Commands</span>
                </div>
                <div className="space-y-6">
                  <div className="group">
                    <code className="text-sm text-purple-400 block font-mono bg-white/5 p-3 rounded-lg border border-white/5 hover:border-purple-500/30 transition-all">/init unity6</code>
                    <p className="text-sm text-zinc-500 mt-2 font-medium leading-relaxed">Настроить базовую структуру проекта.</p>
                  </div>
                  <div className="group pt-6 border-t border-white/5">
                    <div className="flex items-center gap-3 text-purple-400 mb-2">
                      <FileText size={20} />
                      <code className="text-sm font-mono">baza.md</code>
                    </div>
                    <p className="text-sm text-zinc-500 font-medium">Главный файл контекста для ИИ.</p>
                  </div>
                </div>
              </div>

              <div className="bg-[#0d0d0f] p-6 rounded-[2rem] border border-white/10 space-y-8">
                <div className="flex items-center gap-3 mb-2 text-sm font-black text-zinc-300 uppercase">
                  <Code2 size={22} className="text-cyan-500" />
                  <span>CLI Extensions</span>
                </div>
                <div className="space-y-6">
                  <div className="p-3 bg-white/5 rounded-lg border border-white/5 group hover:border-cyan-500/30 transition-all">
                    <code className="text-xs text-purple-400 block font-mono break-all leading-relaxed">gemini install @unity/context7</code>
                  </div>
                  <p className="text-sm text-zinc-500 font-medium leading-relaxed italic">Используйте Context7 для доступа к нативной документации Unity 6.</p>
                </div>
              </div>

              <div className="bg-[#0d0d0f] p-6 rounded-[2rem] border border-white/10 space-y-6">
                <h3 className="text-base font-black text-zinc-600 uppercase tracking-widest mb-6">Unity Glossary</h3>
                <div className="space-y-6">
                   <div className="flex justify-between items-center text-lg">
                     <span className="text-zinc-500 font-medium">Graphics</span>
                     <span className="text-white font-black bg-purple-500/10 px-3 py-1 rounded">URP</span>
                   </div>
                   <div className="flex justify-between items-center text-lg">
                     <span className="text-zinc-500 font-medium">Architecture</span>
                     <span className="text-white font-black bg-purple-500/10 px-3 py-1 rounded">ECS</span>
                   </div>
                   <div className="flex justify-between items-center text-lg">
                     <span className="text-zinc-500 font-medium">Physics</span>
                     <span className="text-white font-black bg-purple-500/10 px-3 py-1 rounded">Havok</span>
                   </div>
                </div>
              </div>
           </div>
        </aside>
      )}
    </div>
  );
};

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
