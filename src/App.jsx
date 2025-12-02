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
  Link as LinkIcon,
  Check,
  Ban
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
const apiKey = ""; 

// --- DATOS INICIALES ---
const INITIAL_METRICS = [
  { time: '00:00', consultas: 0, leads: 0 },
];

const MOCK_LEADS = [
  { id: 1, name: 'Ejemplo Local', email: 'test@local.com', company: 'Demo Inc', status: 'pending', score: 50, date: '2023-10-25' },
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
    pending: 'Pendiente',
    error: 'Rechazado',
  };

  const currentStatus = styles[status] ? status : 'pending';

  return (
    <span className={`flex items-center w-fit px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[currentStatus]}`}>
      {icons[currentStatus]}
      {labels[currentStatus]}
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

// --- MODAL IA ---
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
          <button onClick={onClose} className="hover:bg-white/20 p-1 rounded-full transition-colors"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-6 overflow-y-auto flex-1">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 space-y-4">
              <div className="w-12 h-12 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
              <p className="text-slate-500 animate-pulse">Consultando a Gemini 2.5 Flash...</p>
            </div>
          ) : (
            <div className="prose prose-slate max-w-none">
              <div className="whitespace-pre-wrap text-slate-700 leading-relaxed font-mono text-sm bg-slate-50 p-4 rounded-lg border border-slate-200">{content}</div>
            </div>
          )}
        </div>
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-100 flex justify-end">
          <button onClick={onClose} className="px-4 py-2 bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors">Cerrar</button>
        </div>
      </div>
    </div>
  );
};

// --- APP PRINCIPAL ---

export default function N8nDashboard() {
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // ESTADOS
  const [metrics, setMetrics] = useState(INITIAL_METRICS);
  const [leads, setLeads] = useState(MOCK_LEADS);
  const [loading, setLoading] = useState(false);
  const [newLead, setNewLead] = useState({ name: '', email: '', company: '' });
  const [showModal, setShowModal] = useState(false);

  // CONFIGURACIÓN (URLs de n8n) CON PERSISTENCIA LOCAL
  const [config, setConfig] = useState(() => {
    // Intentamos leer del localStorage al iniciar
    const saved = localStorage.getItem('n8n_config_v1');
    return saved ? JSON.parse(saved) : {
      statsUrl: '',   // GET
      leadsUrl: '',   // POST (Create)
      updateUrl: ''   // POST (Update Status)
    };
  });

  // Guardamos en localStorage cada vez que cambia la config
  useEffect(() => {
    localStorage.setItem('n8n_config_v1', JSON.stringify(config));
  }, [config]);

  // IA STATES
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiTitle, setAiTitle] = useState('');
  const [aiContent, setAiContent] = useState('');

  // 1. OBTENER DATOS (GET)
  const refreshData = async () => {
    setLoading(true);
    if (!config.statsUrl) {
      setTimeout(() => setLoading(false), 500);
      return;
    }

    try {
      const response = await fetch(config.statsUrl, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!response.ok) throw new Error('Error al conectar con n8n');
      const data = await response.json();
      
      const chartData = Array.isArray(data) ? data : (data.datos_grafico || []);
      // Si el GET devuelve leads, podrías actualizar setLeads aquí también

      if (chartData.length > 0) setMetrics(chartData);

    } catch (error) {
      console.error("Error fetching n8n data:", error);
    } finally {
      setLoading(false);
    }
  };

  // 2. ENVIAR NUEVO LEAD (POST)
  const handleSubmitLead = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (!config.leadsUrl) {
      setTimeout(() => { setLoading(false); setShowModal(false); alert("Modo demo - Configura URL POST"); }, 500);
      return;
    }

    try {
      const response = await fetch(config.leadsUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newLead)
      });
      if (!response.ok) throw new Error('Error enviando datos');

      // Optimistic Update
      const newLeadObj = { id: Date.now(), ...newLead, status: 'pending', score: 0, date: new Date().toISOString().split('T')[0] };
      setLeads([newLeadObj, ...leads]);
      setNewLead({ name: '', email: '', company: '' });
      setShowModal(false);
      alert("Lead enviado a n8n y guardado en Sheets");
    } catch (error) {
      alert(`Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  // 3. ACTUALIZAR ESTADO (POST - UPDATE)
  const updateLeadStatus = async (leadEmail, newStatus) => {
    if (!config.updateUrl) {
      alert("Configura la URL de 'Actualizar Estado' en la pestaña Configuración.");
      return;
    }

    // 1. Actualización Optimista (UI cambia instantáneamente)
    const prevLeads = [...leads];
    setLeads(leads.map(l => l.email === leadEmail ? { ...l, status: newStatus } : l));

    try {
      const response = await fetch(config.updateUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: leadEmail, newStatus: newStatus })
      });

      if (!response.ok) throw new Error("Fallo en n8n");
      
    } catch (error) {
      console.error("Error updating status:", error);
      alert("No se pudo actualizar en Google Sheets. Revirtiendo cambio.");
      setLeads(prevLeads); // Rollback si falla
    }
  };

  // --- LÓGICA IA ---
  const callGemini = async (prompt, title) => {
    setAiTitle(title); setAiContent(''); setAiLoading(true); setAiModalOpen(true);
    try {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      });
      const data = await response.json();
      setAiContent(data.candidates?.[0]?.content?.parts?.[0]?.text || "Sin respuesta.");
    } catch (error) { setAiContent("Error IA."); } finally { setAiLoading(false); }
  };

  const analyzeLead = (lead) => {
    callGemini(`Actúa como SDR. Analiza lead: ${lead.name}, empresa: ${lead.company}. 1. Estrategia venta. 2. Email frío corto.`, `Estrategia: ${lead.company}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 flex">
      <AIResultModal isOpen={aiModalOpen} onClose={() => setAiModalOpen(false)} title={aiTitle} content={aiContent} loading={aiLoading} />

      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white hidden md:flex flex-col">
        <div className="p-6 flex items-center gap-3">
          <div className="w-8 h-8 bg-gradient-to-tr from-indigo-500 to-purple-500 rounded-lg flex items-center justify-center font-bold text-white shadow-lg">N8</div>
          <span className="font-bold text-lg tracking-tight">n8n Control</span>
        </div>
        <nav className="flex-1 px-4 py-4 space-y-2">
          {['dashboard', 'leads', 'config'].map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)} className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg capitalize transition-all ${activeTab === tab ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:bg-slate-800'}`}>
              {tab === 'dashboard' && <Activity className="w-5 h-5" />}
              {tab === 'leads' && <Users className="w-5 h-5" />}
              {tab === 'config' && <Settings className="w-5 h-5" />}
              <span>{tab}</span>
            </button>
          ))}
        </nav>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        <header className="bg-white border-b border-slate-200 px-8 py-5 flex justify-between items-center sticky top-0 z-10 shadow-sm/50 backdrop-blur-md bg-white/90">
          <h1 className="text-2xl font-bold text-slate-800 capitalize">{activeTab}</h1>
          <div className="flex items-center gap-4">
             <button onClick={refreshData} className={`p-2 rounded-full hover:bg-slate-100 text-slate-500 transition-all ${loading ? 'animate-spin text-indigo-600' : ''}`}><RefreshCw className="w-5 h-5" /></button>
             <button onClick={() => setShowModal(true)} className="bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-md hover:-translate-y-0.5"><Plus className="w-4 h-4" /><span>Nuevo Lead</span></button>
          </div>
        </header>

        <div className="p-8 max-w-7xl mx-auto space-y-8">
          
          {/* DASHBOARD TAB */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8 animate-in fade-in duration-500">
               <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                 <Card title="Total Leads" value={leads.length} subtext="En sistema" icon={Users} color="bg-blue-500"/>
                 <Card title="Consultas API" value={metrics.reduce((acc, curr) => acc + (curr.consultas || 0), 0)} subtext="Hoy" icon={Database} color="bg-purple-500"/>
               </div>
               <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 h-80">
                 <h3 className="text-lg font-bold text-slate-800 mb-4">Métricas en Tiempo Real</h3>
                 <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={metrics}>
                      <defs><linearGradient id="colorC" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#6366f1" stopOpacity={0.3}/><stop offset="95%" stopColor="#6366f1" stopOpacity={0}/></linearGradient></defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="time" axisLine={false} tickLine={false} />
                      <YAxis axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Area type="monotone" dataKey="consultas" stroke="#6366f1" fillOpacity={1} fill="url(#colorC)" />
                    </AreaChart>
                 </ResponsiveContainer>
               </div>
            </div>
          )}

          {/* LEADS TAB */}
          {activeTab === 'leads' && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm text-slate-600">
                  <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500">
                    <tr>
                      <th className="px-6 py-4">Lead</th>
                      <th className="px-6 py-4">Empresa</th>
                      <th className="px-6 py-4">Estado Actual</th>
                      <th className="px-6 py-4 text-center">Gestión de Estado</th>
                      <th className="px-6 py-4 text-right">IA</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leads.map((lead) => (
                      <tr key={lead.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 font-medium text-slate-900">{lead.name}<div className="text-xs text-slate-400 font-normal">{lead.email}</div></td>
                        <td className="px-6 py-4">{lead.company}</td>
                        <td className="px-6 py-4"><Badge status={lead.status} /></td>
                        <td className="px-6 py-4">
                          <div className="flex justify-center gap-2">
                            <button 
                              onClick={() => updateLeadStatus(lead.email, 'processed')}
                              disabled={lead.status === 'processed'}
                              className={`p-1.5 rounded-md border transition-all ${lead.status === 'processed' ? 'bg-green-100 border-green-200 text-green-700 opacity-50 cursor-not-allowed' : 'bg-white border-slate-200 text-slate-400 hover:border-green-500 hover:text-green-600'}`}
                              title="Marcar como Procesado"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => updateLeadStatus(lead.email, 'error')}
                              disabled={lead.status === 'error'}
                              className={`p-1.5 rounded-md border transition-all ${lead.status === 'error' ? 'bg-red-100 border-red-200 text-red-700 opacity-50 cursor-not-allowed' : 'bg-white border-slate-200 text-slate-400 hover:border-red-500 hover:text-red-600'}`}
                              title="Rechazar Lead"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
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
          
          {/* CONFIG TAB */}
          {activeTab === 'config' && (
            <div className="max-w-2xl mx-auto bg-white p-8 rounded-xl shadow-sm border border-slate-100 space-y-6 animate-in fade-in">
              <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2"><LinkIcon className="w-5 h-5 text-indigo-500" />Conexiones n8n</h3>
              
              {[
                { label: 'URL Estadísticas (GET)', key: 'statsUrl', method: 'GET', placeholder: '.../webhook/dashboard-stats' },
                { label: 'URL Nuevo Lead (POST)', key: 'leadsUrl', method: 'POST', placeholder: '.../webhook/nuevo-lead' },
                { label: 'URL Actualizar Estado (POST)', key: 'updateUrl', method: 'POST', placeholder: '.../webhook/update-status' }
              ].map(field => (
                <div key={field.key} className="space-y-2">
                  <label className="text-sm font-semibold text-slate-700 flex justify-between">{field.label}<span className="text-xs font-normal text-slate-400">{field.method}</span></label>
                  <input type="text" value={config[field.key]} onChange={(e) => setConfig({...config, [field.key]: e.target.value})} placeholder={field.placeholder} className="w-full px-4 py-2 rounded-lg border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none font-mono text-xs text-slate-600" />
                </div>
              ))}

              <div className="pt-4 border-t border-slate-100">
                <button onClick={() => setActiveTab('leads')} className="w-full bg-slate-900 text-white py-3 rounded-lg hover:bg-slate-800 transition-colors font-medium">Guardar Configuración</button>
              </div>
            </div>
          )}

        </div>
      </main>

      {/* MODAL NUEVO LEAD */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 space-y-4 animate-in zoom-in-95">
            <h3 className="font-bold text-slate-800">Nuevo Lead</h3>
            <form onSubmit={handleSubmitLead} className="space-y-4">
              <input required type="text" placeholder="Nombre" value={newLead.name} onChange={e => setNewLead({...newLead, name: e.target.value})} className="w-full px-3 py-2 border rounded-lg" />
              <input required type="email" placeholder="Email" value={newLead.email} onChange={e => setNewLead({...newLead, email: e.target.value})} className="w-full px-3 py-2 border rounded-lg" />
              <input required type="text" placeholder="Empresa" value={newLead.company} onChange={e => setNewLead({...newLead, company: e.target.value})} className="w-full px-3 py-2 border rounded-lg" />
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="flex-1 px-4 py-2 border rounded-lg">Cancelar</button>
                <button type="submit" disabled={loading} className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg">{loading ? 'Enviando...' : 'Guardar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}