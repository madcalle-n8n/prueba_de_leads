import React, { useState, useEffect } from 'react';
import { 
  Activity, 
  Users, 
  Database, 
  Plus, 
  Search, 
  CheckCircle, 
  AlertCircle, 
  Clock, 
  Settings,
  RefreshCw,
  Zap,
  Sparkles,
  MessageSquare,
  X,
  Link as LinkIcon
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  AreaChart, 
  Area,
  BarChart,
  Bar
} from 'recharts';

// --- CONFIGURACIÓN GEMINI API ---
const apiKey = ""; // La clave se inyecta automáticamente en el entorno de ejecución

// --- DATOS INICIALES (Placeholder hasta que conectes n8n) ---
const INITIAL_METRICS = [
  { time: '00:00', consultas: 0, leads: 0 },
  { time: '04:00', consultas: 0, leads: 0 },
  { time: '08:00', consultas: 0, leads: 0 },
];

const MOCK_LEADS = [
  { id: 1, name: 'Ana García', email: 'ana.garcia@empresa.com', company: 'TechSolutions', status: 'processed', score: 85, date: '2023-10-25' },
  { id: 2, name: 'Carlos Ruiz', email: 'carlos.r@startuplab.es', company: 'StartupLab', status: 'pending', score: 40, date: '2023-10-25' },
];

// --- COMPONENTES UI ---

const Badge = ({ status }) => {
  const styles = {
    processed: 'bg-green-100 text-green-800 border-green-200',
    pending: 'bg-yellow-100 text-yellow-800 border-yellow-200',
    error: 'bg-red-100 text-red-800 border-red-200',
  };
  
  const icons = {
    processed: <CheckCircle className="w-3 h-3 mr-1" />,
    pending: <Clock className="w-3 h-3 mr-1" />,
    error: <AlertCircle className="w-3 h-3 mr-1" />,
  };

  const labels = {
    processed: 'Procesado',
    pending: 'En Cola',
    error: 'Fallido',
  };

  return (
    <span className={`flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[status] || styles.pending}`}>
      {icons[status]}
      {labels[status]}
    </span>
  );
};

const Card = ({ title, value, subtext, icon: Icon, color }) => (
  <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 hover:shadow-md transition-shadow">
    <div className="flex items-center justify-between mb-4">
      <h3 className="text-slate-500 text-sm font-medium">{title}</h3>
      <div className={`p-2 rounded-lg ${color}`}>
        <Icon className="w-5 h-5 text-white" />
      </div>
    </div>
    <div className="flex flex-col">
      <span className="text-2xl font-bold text-slate-800">{value}</span>
      <span className="text-xs text-slate-400 mt-1">{subtext}</span>
    </div>
  </div>
);

// --- MODAL DE RESULTADOS IA ---
const AIResultModal = ({ isOpen, onClose, title, content, loading }) => {
  if (!isOpen) return null;
  
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full overflow-hidden flex flex-col max-h-[85vh] animate-in zoom-in-95 duration-200">
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 px-6 py-4 flex justify-between items-center text-white">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-yellow-300 animate-pulse" />
            <h3 className="font-bold text-lg">{title}</h3>
          </div>
          <button onClick={onClose} className="hover:bg-white/20 p-1 rounded-full transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
              <p className="text-slate-500 animate-pulse">Consultando a Gemini 2.5 Flash...</p>
            </div>
          ) : (
            <div className="prose prose-slate max-w-none">
              {content ? (
                <div className="whitespace-pre-wrap text-slate-700 leading-relaxed font-mono text-sm bg-slate-50 p-4 rounded-lg border border-slate-200">
                  {content}
                </div>
              ) : (
                <p className="text-slate-400 italic">No se pudo generar una respuesta.</p>
              )}
            </div>
          )}
        </div>
        
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end">
          <button 
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

// --- APP PRINCIPAL ---

export default function N8nDashboard() {
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // ESTADOS DE DATOS
  const [metrics, setMetrics] = useState(INITIAL_METRICS);
  const [leads, setLeads] = useState(MOCK_LEADS);
  const [loading, setLoading] = useState(false);
  
  // ESTADOS DE CONFIGURACIÓN (URLs de n8n)
  // Nota: En una app real, esto podría guardarse en localStorage
  const [config, setConfig] = useState({
    statsUrl: '', // URL del Webhook GET (Dashboard Stats)
    leadsUrl: ''  // URL del Webhook POST (Nuevo Lead)
  });

  // ESTADOS DEL FORMULARIO
  const [newLead, setNewLead] = useState({ name: '', email: '', company: '' });
  const [showModal, setShowModal] = useState(false);

  // ESTADOS PARA IA (GEMINI)
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiTitle, setAiTitle] = useState('');
  const [aiContent, setAiContent] = useState('');

  // --- LÓGICA DE CONEXIÓN CON N8N ---

  // 1. OBTENER DATOS (GET)
  const refreshData = async () => {
    setLoading(true);
    
    if (!config.statsUrl) {
      // Si no hay URL configurada, simulamos para no romper la demo
      setTimeout(() => {
        setLoading(false);
        if (metrics === INITIAL_METRICS) alert("¡Recuerda configurar tu URL de n8n en la pestaña Configuración!");
      }, 800);
      return;
    }

    try {
      // LLAMADA REAL A TU N8N
      const response = await fetch(config.statsUrl, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });

      if (!response.ok) throw new Error('Error al conectar con n8n');
      
      const data = await response.json();
      
      // Verificamos si recibimos un array directo o un objeto con datos
      const chartData = Array.isArray(data) ? data : (data.data_para_grafico || []);
      
      if (chartData.length > 0) {
        setMetrics(chartData);
      } else {
        console.warn("Formato de datos recibido no válido:", data);
      }

    } catch (error) {
      console.error("Error fetching n8n data:", error);
      alert(`Error de conexión: ${error.message}. Verifica que el Webhook de n8n esté activo y CORS habilitado.`);
    } finally {
      setLoading(false);
    }
  };

  // 2. ENVIAR DATOS (POST)
  const handleSubmitLead = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (!config.leadsUrl) {
      // Simulación Fallback
      setTimeout(() => {
        const simulatedLead = {
          id: leads.length + 1,
          ...newLead,
          status: 'pending',
          score: 0,
          date: new Date().toISOString().split('T')[0]
        };
        setLeads([simulatedLead, ...leads]);
        setNewLead({ name: '', email: '', company: '' });
        setShowModal(false);
        setLoading(false);
        alert("Lead creado (Modo Simulación). Configura la URL POST para envío real.");
      }, 800);
      return;
    }

    try {
      // LLAMADA REAL A TU N8N
      const response = await fetch(config.leadsUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newLead)
      });

      if (!response.ok) throw new Error('Error enviando datos a n8n');

      // Éxito
      const newLeadObj = {
          id: Date.now(),
          ...newLead,
          status: 'pending', // n8n debería procesarlo
          score: 0,
          date: new Date().toISOString().split('T')[0]
      };
      
      setLeads([newLeadObj, ...leads]);
      setNewLead({ name: '', email: '', company: '' });
      setShowModal(false);
      alert("¡Lead enviado correctamente a n8n!");

    } catch (error) {
      console.error("Error sending lead:", error);
      alert(`Error al enviar: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // --- LÓGICA IA (GEMINI) ---
  const callGemini = async (prompt, title) => {
    setAiTitle(title);
    setAiContent('');
    setAiLoading(true);
    setAiModalOpen(true);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );

      const data = await response.json();
      const generatedText = data.candidates?.[0]?.content?.parts?.[0]?.text || "No se recibió respuesta.";
      setAiContent(generatedText);
    } catch (error) {
      setAiContent("Error de conexión con IA.");
    } finally {
      setAiLoading(false);
    }
  };

  const analyzeDashboard = () => {
    // Analizamos los datos REALES del estado 'metrics'
    const dataString = JSON.stringify(metrics);
    const prompt = `Actúa como un analista de datos DevOps. Analiza estos datos de uso de n8n: ${dataString}. 
    Indica horas pico, posibles cuellos de botella y si la relación consultas/leads es saludable.`;
    callGemini(prompt, "✨ Análisis del Flujo de Datos");
  };

  const analyzeLead = (lead) => {
    const prompt = `Actúa como SDR experto. Analiza el lead: ${lead.name} de ${lead.company}. 
    1. Estrategia de venta breve.
    2. Email de contacto frío personalizado (asunto + cuerpo).`;
    callGemini(prompt, `✨ Estrategia para ${lead.company}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex">
      
      <AIResultModal 
        isOpen={aiModalOpen} 
        onClose={() => setAiModalOpen(false)} 
        title={aiTitle} 
        content={aiContent} 
        loading={aiLoading} 
      />

      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white hidden md:flex flex-col">
        <div className="p-6 flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-lg flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-500/30">
            N8
          </div>
          <span className="font-bold text-lg tracking-tight">n8n Control</span>
        </div>
        
        <nav className="flex-1 px-4 py-4 space-y-2">
          <button onClick={() => setActiveTab('dashboard')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${activeTab === 'dashboard' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:bg-slate-800'}`}>
            <Activity className="w-5 h-5" />
            <span>Monitor</span>
          </button>
          
          <button onClick={() => setActiveTab('leads')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${activeTab === 'leads' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:bg-slate-800'}`}>
            <Users className="w-5 h-5" />
            <span>Leads CRM</span>
          </button>

          <button onClick={() => setActiveTab('config')} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-all ${activeTab === 'config' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:bg-slate-800'}`}>
            <Settings className="w-5 h-5" />
            <span>Configuración</span>
          </button>
        </nav>

        <div className="p-4 border-t border-slate-800">
          <div className="flex items-center gap-3 bg-slate-800/50 p-3 rounded-lg border border-slate-700">
            <div className={`w-2.5 h-2.5 rounded-full ${config.statsUrl ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-slate-300">Estado Conexión</span>
              <span className="text-[10px] text-slate-500">{config.statsUrl ? 'Conectado' : 'Sin Configurar'}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Contenido Principal */}
      <main className="flex-1 overflow-y-auto">
        <header className="bg-white border-b border-slate-200 px-8 py-5 flex justify-between items-center sticky top-0 z-10 shadow-sm/50 backdrop-blur-md bg-white/90">
          <h1 className="text-2xl font-bold text-slate-800">
            {activeTab === 'dashboard' && 'Panel de Control'}
            {activeTab === 'leads' && 'Gestión de Leads'}
            {activeTab === 'config' && 'Conexión API'}
          </h1>
          
          <div className="flex items-center gap-4">
            {/* Indicador de URL configurada */}
            {!config.statsUrl && (
              <span className="text-xs text-orange-600 bg-orange-50 px-3 py-1 rounded-full border border-orange-100 hidden sm:block">
                ⚠️ Modo Demo (Configura la URL)
              </span>
            )}
            
            <button 
              onClick={refreshData}
              className={`p-2 rounded-full hover:bg-slate-100 text-slate-500 transition-all ${loading ? 'animate-spin text-indigo-600' : ''}`}
              title="Recargar datos de n8n"
            >
              <RefreshCw className="w-5 h-5" />
            </button>
            <button 
              onClick={() => setShowModal(true)}
              className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-md shadow-indigo-200 transition-all hover:-translate-y-0.5"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Lead</span>
            </button>
          </div>
        </header>

        <div className="p-8 max-w-7xl mx-auto space-y-8">
          
          {/* --- VISTA DASHBOARD --- */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8 animate-in fade-in duration-500">
              {/* KPIs */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <Card title="Ejecuciones Totales" value="2,405" subtext="Últimas 24h" icon={Activity} color="bg-indigo-500"/>
                <Card title="Leads Procesados" value={leads.length} subtext="En base de datos" icon={Users} color="bg-blue-500"/>
                <Card title="Errores de Workflow" value="3" subtext="Requiere atención" icon={AlertCircle} color="bg-red-500"/>
                <Card title="Tiempo Promedio" value="1.2s" subtext="Por ejecución" icon={Zap} color="bg-amber-500"/>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Gráfico Principal */}
                <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border border-slate-100">
                  <div className="flex justify-between items-start mb-6">
                    <div>
                      <h3 className="text-lg font-bold text-slate-800">Tráfico de Automatización</h3>
                      <p className="text-sm text-slate-500">Datos en tiempo real desde n8n</p>
                    </div>
                    <button 
                      onClick={analyzeDashboard}
                      className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-semibold hover:bg-indigo-100 transition-colors"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Analizar
                    </button>
                  </div>
                  
                  {metrics.length > 0 ? (
                    <div className="h-80 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={metrics}>
                          <defs>
                            <linearGradient id="colorConsultas" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                          <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                          <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12}} />
                          <Tooltip 
                            contentStyle={{borderRadius: '8px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}}
                          />
                          <Area type="monotone" dataKey="consultas" stroke="#6366f1" strokeWidth={3} fillOpacity={1} fill="url(#colorConsultas)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <div className="h-80 flex items-center justify-center bg-slate-50 rounded-lg border border-dashed border-slate-200">
                      <div className="text-center text-slate-400">
                        <Database className="w-8 h-8 mx-auto mb-2 opacity-50" />
                        <p>No hay datos disponibles.</p>
                        <p className="text-xs">Configura la URL de n8n para ver métricas reales.</p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Gráfico Secundario */}
                <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
                  <div className="mb-6">
                    <h3 className="text-lg font-bold text-slate-800">Ingreso de Leads</h3>
                    <p className="text-sm text-slate-500">Volumen por hora</p>
                  </div>
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={metrics}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                        <XAxis dataKey="time" hide />
                        <Tooltip cursor={{fill: 'transparent'}} contentStyle={{borderRadius: '8px'}} />
                        <Bar dataKey="leads" fill="#f97316" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* --- VISTA LEADS --- */}
          {activeTab === 'leads' && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                <div className="relative max-w-xs w-full">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input type="text" placeholder="Buscar..." className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none" />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500">
                    <tr>
                      <th className="px-6 py-4">Lead</th>
                      <th className="px-6 py-4">Empresa</th>
                      <th className="px-6 py-4">Estado</th>
                      <th className="px-6 py-4 text-center">Score</th>
                      <th className="px-6 py-4 text-right">Acciones IA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leads.map((lead) => (
                      <tr key={lead.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 font-medium text-slate-900">{lead.name}<div className="text-xs text-slate-400 font-normal">{lead.email}</div></td>
                        <td className="px-6 py-4">{lead.company}</td>
                        <td className="px-6 py-4"><Badge status={lead.status} /></td>
                        <td className="px-6 py-4 text-center font-bold" style={{ color: lead.score > 80 ? '#16a34a' : '#ca8a04' }}>{lead.score}</td>
                        <td className="px-6 py-4 text-right">
                          <button onClick={() => analyzeLead(lead)} className="text-indigo-600 hover:text-indigo-800 font-medium text-xs flex items-center justify-end gap-1 ml-auto">
                            <Sparkles className="w-3 h-3" /> Analizar
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          
          {/* --- VISTA CONFIGURACIÓN --- */}
          {activeTab === 'config' && (
            <div className="max-w-2xl mx-auto animate-in fade-in duration-500">
              <div className="bg-white p-8 rounded-xl shadow-sm border border-slate-100 space-y-8">
                <div>
                  <h3 className="text-xl font-bold text-slate-800 mb-2 flex items-center gap-2">
                    <LinkIcon className="w-5 h-5 text-indigo-500" />
                    Conexión de Webhooks
                  </h3>
                  <p className="text-slate-500 text-sm">
                    Para que el Dashboard funcione, pega aquí las URLs de Producción de tus Workflows de n8n.
                  </p>
                </div>

                <div className="space-y-6">
                  {/* URL ESTADÍSTICAS */}
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-slate-700 flex justify-between">
                      URL Estadísticas (GET)
                      <span className="text-xs font-normal text-slate-400">Para el Gráfico</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-slate-400 font-mono text-xs">GET</span>
                      <input 
                        type="text" 
                        value={config.statsUrl}
                        onChange={(e) => setConfig({...config, statsUrl: e.target.value})}
                        placeholder="https://tu-instancia.n8n.cloud/webhook/dashboard-stats"
                        className="w-full pl-12 pr-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none font-mono text-xs text-slate-600"
                      />
                    </div>
                  </div>

                  {/* URL NUEVO LEAD */}
                  <div className="space-y-2">
                    <label className="text-sm font-semibold text-slate-700 flex justify-between">
                      URL Nuevo Lead (POST)
                      <span className="text-xs font-normal text-slate-400">Para el Formulario</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-slate-400 font-mono text-xs">POST</span>
                      <input 
                        type="text" 
                        value={config.leadsUrl}
                        onChange={(e) => setConfig({...config, leadsUrl: e.target.value})}
                        placeholder="https://tu-instancia.n8n.cloud/webhook/nuevo-lead"
                        className="w-full pl-12 pr-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none font-mono text-xs text-slate-600"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <button onClick={() => setActiveTab('dashboard')} className="w-full bg-slate-900 text-white py-3 rounded-lg hover:bg-slate-800 transition-colors font-medium">
                    Guardar y Volver al Dashboard
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>

      {/* MODAL: Nuevo Lead */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h3 className="font-bold text-slate-800">Registrar Lead Manual</h3>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">&times;</button>
            </div>
            
            <form onSubmit={handleSubmitLead} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Nombre</label>
                <input required type="text" value={newLead.name} onChange={(e) => setNewLead({...newLead, name: e.target.value})} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="Ej. Ana Torres" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input required type="email" value={newLead.email} onChange={(e) => setNewLead({...newLead, email: e.target.value})} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="ana@empresa.com" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Empresa</label>
                <input required type="text" value={newLead.company} onChange={(e) => setNewLead({...newLead, company: e.target.value})} className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none" placeholder="Tech S.A." />
              </div>
              
              <div className="pt-4 flex gap-3">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50">Cancelar</button>
                <button type="submit" disabled={loading} className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 flex justify-center items-center gap-2">
                  {loading ? <RefreshCw className="w-4 h-4 animate-spin"/> : <Zap className="w-4 h-4" />}
                  {loading ? 'Enviando...' : 'Enviar a n8n'}
                </button>
              </div>
            </form>
            {config.leadsUrl ? (
               <div className="bg-green-50 px-6 py-2 text-xs text-green-700 border-t border-green-100 flex items-center gap-2">
                 <div className="w-2 h-2 bg-green-500 rounded-full"></div> Conectado a n8n
               </div>
            ) : (
              <div className="bg-orange-50 px-6 py-2 text-xs text-orange-700 border-t border-orange-100">
                ⚠️ Sin URL configurada (Modo Simulación)
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}