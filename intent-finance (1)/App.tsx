import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Header } from './components/Header';
import { MonthlyView } from './components/MonthlyView';
import { AnnualView } from './components/AnnualView';
import { CheckInModal } from './components/CheckInModal';
import { EditModal } from './components/EditModal';
import { ViewState, PlanStatus, YearData, MonthlyData, Category, Milestone } from './types';
import { Compass, Loader2 } from 'lucide-react';
import { supabase } from './lib/supabase';

// Categorias Padrão Expandidas
const defaultCategories: Category[] = [
  { id: 'fixed', name: 'Gastos Fixos', plannedAmount: 0, icon: 'Zap', color: 'white' },
  { id: 'housing', name: 'Moradia', plannedAmount: 0, icon: 'Home', color: 'blue' },
  { id: 'food', name: 'Alimentação', plannedAmount: 0, icon: 'Coffee', color: 'orange' },
  { id: 'health', name: 'Saúde & Família', plannedAmount: 0, icon: 'HeartPulse', color: 'sage' },
  { id: 'school', name: 'Escola/Educação', plannedAmount: 0, icon: 'Box', color: 'pink' },
  { id: 'transport', name: 'Carro/Transporte', plannedAmount: 0, icon: 'Car', color: 'blue' },
  { id: 'insurance', name: 'Seguros', plannedAmount: 0, icon: 'ShieldCheck', color: 'sage' },
  { id: 'diapers', name: 'Fraldas/Farmácia', plannedAmount: 0, icon: 'ShoppingBag', color: 'cyan' },
  { id: 'therapies', name: 'Terapias', plannedAmount: 0, icon: 'HeartPulse', color: 'purple' },
  { id: 'maintenance', name: 'Manutenção Casa', plannedAmount: 0, icon: 'Home', color: 'white' },
  { id: 'subs', name: 'Assinaturas/TV', plannedAmount: 0, icon: 'Sparkles', color: 'purple' },
  { id: 'leisure', name: 'Lazer', plannedAmount: 0, icon: 'Sparkles', color: 'purple' },
  { id: 'gifts', name: 'Presentes', plannedAmount: 0, icon: 'ShoppingBag', color: 'pink' },
  { id: 'shopping', name: 'Compras', plannedAmount: 0, icon: 'ShoppingBag', color: 'white' },
  { id: 'others', name: 'Outros', plannedAmount: 0, icon: 'Box', color: 'white' },
  { id: 'investments', name: 'Investimentos', plannedAmount: 0, icon: 'TrendingUp', color: 'gold' },
];

const defaultMilestones: Milestone[] = [
    { id: '1', name: 'Reserva de Emergência', targetAmount: 50000, currentAmount: 0, icon: 'ShieldCheck', color: 'gold' },
    { id: '2', name: 'Viagem 2026', targetAmount: 20000, currentAmount: 0, icon: 'Plane', color: 'sage' }
];

export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [currentView, setCurrentView] = useState<ViewState>('monthly');
  const [isCheckInOpen, setIsCheckInOpen] = useState(false);
  const [checkInStep, setCheckInStep] = useState<{ type: 'surplus' | 'deficit', isOpen: boolean }>({ type: 'surplus', isOpen: false });
  const [currentDate, setCurrentDate] = useState(new Date(2026, 0, 1));
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const [financialData, setFinancialData] = useState<YearData>({});
  const [milestones, setMilestones] = useState<Milestone[]>(defaultMilestones);

  // Fallback function for Local Storage
  const loadFromLocalStorage = useCallback(() => {
    const savedData = localStorage.getItem('intent_financialData');
    const savedMilestones = localStorage.getItem('intent_milestones');
    if (savedData) setFinancialData(JSON.parse(savedData));
    if (savedMilestones) setMilestones(JSON.parse(savedMilestones));
  }, []);

  // Inicialização do Supabase Auth e Dados
  useEffect(() => {
    const init = async () => {
      if (!supabase) {
        console.warn("Supabase not configured. Using local storage.");
        loadFromLocalStorage();
        setIsLoading(false);
        return;
      }

      try {
        const { data: { session } } = await supabase.auth.getSession();
        setUser(session?.user ?? null);

        if (session?.user) {
          // Buscar Milestones
          const { data: dbMilestones } = await supabase
            .from('milestones')
            .select('*')
            .order('inserted_at', { ascending: true });
          
          if (dbMilestones && dbMilestones.length > 0) {
            setMilestones(dbMilestones);
          }

          // Buscar Dados Financeiros
          const { data: dbMonthly } = await supabase
            .from('monthly_data')
            .select('*');
          
          if (dbMonthly) {
            const transformed: YearData = {};
            dbMonthly.forEach(row => {
              transformed[row.month_key] = {
                income: Number(row.income),
                categories: row.categories
              };
            });
            setFinancialData(transformed);
          }
        } else {
          loadFromLocalStorage();
        }
      } catch (err) {
        console.error("Supabase init error:", err);
        loadFromLocalStorage();
      } finally {
        setIsLoading(false);
      }
    };

    init();
  }, [loadFromLocalStorage]);

  // Sync automático com Supabase ou LocalStorage
  useEffect(() => {
    if (isLoading) return;

    const timer = setTimeout(async () => {
      const currentMonthKey = getMonthKey(currentDate);
      const dataToSync = financialData[currentMonthKey];

      // Always sync to localStorage as a safety net
      localStorage.setItem('intent_financialData', JSON.stringify(financialData));
      localStorage.setItem('intent_milestones', JSON.stringify(milestones));

      if (user && supabase && dataToSync) {
        await supabase
          .from('monthly_data')
          .upsert({ 
            user_id: user.id,
            month_key: currentMonthKey,
            income: dataToSync.income,
            categories: dataToSync.categories
          }, { onConflict: 'user_id,month_key' });
      }
    }, 2000);

    return () => clearTimeout(timer);
  }, [financialData, currentDate, user, isLoading, milestones]);

  const handleMouseMove = (e: React.MouseEvent) => {
    setMousePos({ x: e.clientX, y: e.clientY });
  };

  const getMonthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  const currentMonthKey = getMonthKey(currentDate);
  
  const currentData: MonthlyData = useMemo(() => {
    if (financialData[currentMonthKey]) {
      return financialData[currentMonthKey];
    }
    return {
      income: 0,
      categories: JSON.parse(JSON.stringify(defaultCategories))
    };
  }, [financialData, currentMonthKey]);

  const handleUpdateIncome = (val: number) => {
    setFinancialData(prev => ({
      ...prev,
      [currentMonthKey]: { ...currentData, income: val }
    }));
  };

  const handleUpdateCategory = async (id: string, val: number) => {
    const oldCategory = currentData.categories.find(c => c.id === id);
    const oldAmount = oldCategory ? oldCategory.plannedAmount : 0;
    const diff = val - oldAmount;

    setFinancialData(prev => {
      const newData = { ...currentData };
      const catIndex = newData.categories.findIndex(c => c.id === id);
      if (catIndex >= 0) {
        newData.categories[catIndex].plannedAmount = val;
      }
      return { ...prev, [currentMonthKey]: newData };
    });

    if (id.startsWith('cat_meta_')) {
        const milestoneId = id.replace('cat_meta_', '');
        if (diff !== 0) {
            setMilestones(prev => prev.map(m => {
                if (m.id === milestoneId) {
                    const newVal = Math.max(0, m.currentAmount + diff);
                    // Update meta no DB se logado
                    if (user && supabase) {
                        supabase.from('milestones').update({ current_amount: newVal }).eq('id', m.id).then();
                    }
                    return { ...m, currentAmount: newVal };
                }
                return m;
            }));
        }
    }
  };

  const handleAddMilestone = async (m: Omit<Milestone, 'id'>) => {
    let newMilestone: Milestone;
    
    if (user && supabase) {
        const { data, error } = await supabase
            .from('milestones')
            .insert([{ ...m, user_id: user.id }])
            .select()
            .single();
        if (error) return;
        newMilestone = data;
    } else {
        newMilestone = { ...m, id: Date.now().toString() };
    }

    setMilestones(prev => [...prev, newMilestone]);

    setFinancialData(prev => {
        const monthData = prev[currentMonthKey] || { income: 0, categories: JSON.parse(JSON.stringify(defaultCategories)) };
        const exists = monthData.categories.some(c => c.name === m.name);
        if (!exists) {
            const newCategory: Category = {
                id: `cat_meta_${newMilestone.id}`,
                name: m.name,
                plannedAmount: 0,
                icon: m.icon || 'TrendingUp',
                color: 'gold'
            };
            return {
                ...prev,
                [currentMonthKey]: {
                    ...monthData,
                    categories: [...monthData.categories, newCategory]
                }
            };
        }
        return prev;
    });
  };

  const handleEditMilestone = async (m: Milestone) => {
    if (user && supabase) {
        await supabase.from('milestones').update(m).eq('id', m.id);
    }
    setMilestones(prev => prev.map(item => item.id === m.id ? m : item));
    
    setFinancialData(prev => {
        const newData = { ...prev };
        Object.keys(newData).forEach(key => {
            newData[key].categories = newData[key].categories.map(c => {
                if (c.id === `cat_meta_${m.id}`) {
                    return { ...c, name: m.name, icon: m.icon, color: 'gold' };
                }
                return c;
            });
        });
        return newData;
    });
  };

  const handleDeleteMilestone = async (id: string) => {
    if (user && supabase) {
        await supabase.from('milestones').delete().eq('id', id);
    }
    setMilestones(prev => prev.filter(item => item.id !== id));
  };

  const handleSmartClone = () => {
    const prevDate = new Date(currentDate);
    prevDate.setMonth(currentDate.getMonth() - 1);
    const prevKey = getMonthKey(prevDate);
    
    if (financialData[prevKey]) {
      const prevData = financialData[prevKey];
      const variableCategories = ['gifts', 'shopping', 'others', 'leisure', 'maintenance'];
      const smartCategories = prevData.categories.map(cat => {
          if (variableCategories.includes(cat.id) && !cat.id.startsWith('cat_meta_')) {
              return { ...cat, plannedAmount: 0 };
          }
          return cat;
      });

      setFinancialData(prev => ({
        ...prev,
        [currentMonthKey]: {
            income: prevData.income,
            categories: smartCategories
        }
      }));
    }
  };

  const handleCheckInValue = (amount: number) => {
    const investmentCat = currentData.categories.find(c => c.id === 'investments');
    if (!investmentCat) return;

    let newVal = investmentCat.plannedAmount;
    if (checkInStep.type === 'surplus') {
        newVal += amount;
    } else {
        newVal -= amount;
        if (newVal < 0) newVal = 0;
    }

    handleUpdateCategory('investments', newVal);
    setCheckInStep({ ...checkInStep, isOpen: false });
    setCurrentView('monthly');
  };

  const changeMonth = (delta: number) => {
    const newDate = new Date(currentDate);
    newDate.setMonth(newDate.getMonth() + delta);
    setCurrentDate(newDate);
  };

  const getFinancialStatus = () => {
    const total = currentData.categories.reduce((acc, c) => acc + c.plannedAmount, 0);
    if (currentData.income === 0) return "Defina sua renda para começar";
    const ratio = (total / currentData.income) * 100;
    if (ratio > 100) return "Atenção: Você planejou mais do que ganha.";
    if (ratio < 80) return "Você tem margem para investir mais.";
    return `${ratio.toFixed(0)}% da sua renda está alocada.`;
  };

  if (isLoading) {
    return (
        <div className="min-h-screen bg-[#121212] flex items-center justify-center">
            <Loader2 className="text-sage animate-spin" size={40} />
        </div>
    );
  }

  return (
    <div 
        className="min-h-screen bg-[#121212] font-sans selection:bg-sage selection:text-white flex justify-center overflow-hidden"
        onMouseMove={handleMouseMove}
    >
      {(!user || !supabase) && (
          <div className="fixed top-4 right-4 z-[100]">
              <span className="text-[10px] text-white/20 uppercase tracking-widest bg-white/5 px-3 py-1 rounded-full border border-white/10">Offline Mode</span>
          </div>
      )}

      <div className="w-full max-w-md relative flex flex-col z-10">
        
        <Header 
          currentView={currentView} 
          setView={setCurrentView} 
          currentDate={currentDate}
          onPrevMonth={() => changeMonth(currentView === 'monthly' ? -1 : -12)}
          onNextMonth={() => changeMonth(currentView === 'monthly' ? 1 : 12)}
          financialStatus={getFinancialStatus()}
        />

        <main className="flex-1 p-6 relative">
            {currentView === 'monthly' ? (
                <MonthlyView 
                  data={currentData} 
                  onUpdateIncome={handleUpdateIncome}
                  onUpdateCategory={handleUpdateCategory}
                  onQuickClone={handleSmartClone}
                />
            ) : (
                <AnnualView 
                    currentMonthData={currentData} 
                    fullFinancialData={financialData}
                    currentYear={currentDate.getFullYear()}
                    milestones={milestones}
                    onAddMilestone={handleAddMilestone}
                    onEditMilestone={handleEditMilestone}
                    onDeleteMilestone={handleDeleteMilestone}
                />
            )}
        </main>

        {currentView === 'monthly' && (
            <div className="fixed bottom-28 right-6 z-20">
                <button 
                    onClick={() => setIsCheckInOpen(true)}
                    className="size-14 rounded-full bg-[#1C1C1E] border border-white/10 text-white shadow-lg shadow-black/50 flex items-center justify-center hover:scale-105 active:scale-95 transition-all group"
                >
                    <Compass size={28} className="text-sage group-hover:rotate-45 transition-transform duration-500" />
                </button>
            </div>
        )}

        {/* Parallax Background */}
        <div className="fixed top-0 left-0 w-full h-full pointer-events-none -z-10 overflow-hidden">
            <div 
                className="absolute top-[10%] left-[50%] -translate-x-1/2 w-[500px] h-[500px] bg-white/5 rounded-full blur-[120px] opacity-20 transition-transform duration-75 ease-out"
                style={{ transform: `translate(calc(-50% + ${mousePos.x * 0.02}px), ${mousePos.y * 0.02}px)` }}
            ></div>
            <div 
                className="absolute bottom-[-10%] right-[-10%] w-[300px] h-[300px] bg-sage/5 rounded-full blur-[100px] opacity-10 transition-transform duration-100 ease-out"
                style={{ transform: `translate(${-mousePos.x * 0.03}px, ${-mousePos.y * 0.03}px)` }}
            ></div>
        </div>

        <CheckInModal 
            isOpen={isCheckInOpen} 
            onClose={() => setIsCheckInOpen(false)} 
            onAdjust={(status) => {
                if (status === 'above') setCheckInStep({ type: 'surplus', isOpen: true });
                else if (status === 'below') setCheckInStep({ type: 'deficit', isOpen: true });
            }}
        />

        <EditModal 
            isOpen={checkInStep.isOpen}
            onClose={() => setCheckInStep({ ...checkInStep, isOpen: false })}
            title={checkInStep.type === 'surplus' ? "Quanto Sobrou?" : "Qual foi o Excesso?"}
            initialValue={0}
            onSave={handleCheckInValue}
        />

      </div>
    </div>
  );
}