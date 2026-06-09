import { Calendar, Clock } from 'lucide-react';
import { WeekAppointment } from '@/hooks/useCabinetStats';
import { format, addDays, startOfWeek } from 'date-fns';
import { fr } from 'date-fns/locale';

interface MiniCalendarProps {
  appointments: WeekAppointment[];
}

const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export default function MiniCalendar({ appointments }: MiniCalendarProps) {
  const today = new Date();
  const monday = startOfWeek(today, { weekStartsOn: 1 });
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));

  const apptsByDay = new Map<string, WeekAppointment[]>();
  appointments.forEach(a => {
    const key = format(new Date(a.start_time), 'yyyy-MM-dd');
    const arr = apptsByDay.get(key) || [];
    arr.push(a);
    apptsByDay.set(key, arr);
  });

  return (
    <div className="glass-card rounded-3xl p-6 border-white/5 h-full flex flex-col">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#c9a96e]" />
          <h3 className="text-[10px] font-black text-white uppercase tracking-widest">Cette semaine</h3>
        </div>
      </div>

      {/* Day headers */}
      <div className="grid grid-cols-7 gap-1 mb-3">
        {days.map(d => {
          const isToday = format(d, 'yyyy-MM-dd') === format(today, 'yyyy-MM-dd');
          const dayKey = format(d, 'yyyy-MM-dd');
          const hasAppts = (apptsByDay.get(dayKey) || []).length > 0;
          return (
            <div key={dayKey} className="flex flex-col items-center gap-1">
              <span className="text-[8px] font-black text-gray-600 uppercase">
                {format(d, 'EEE', { locale: fr }).slice(0, 2)}
              </span>
              <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-black ${
                isToday
                  ? 'bg-[#c9a96e] text-black'
                  : 'text-gray-400'
              }`}>
                {format(d, 'd')}
              </div>
              {hasAppts && (
                <div className="w-1 h-1 rounded-full bg-[#c9a96e]" />
              )}
            </div>
          );
        })}
      </div>

      {/* Upcoming appointments */}
      <div className="flex-1 space-y-2 overflow-y-auto mt-2">
        {appointments.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-20 gap-2">
            <Calendar className="w-6 h-6 text-gray-700" />
            <p className="text-[10px] text-gray-600">Aucun rendez-vous cette semaine</p>
          </div>
        ) : (
          appointments.slice(0, 5).map(a => (
            <div
              key={a.id}
              className="flex items-start gap-3 p-2.5 rounded-xl bg-white/[0.02] border border-white/5"
            >
              <div className="flex items-center gap-1 text-[9px] text-gray-500 mt-0.5 whitespace-nowrap">
                <Clock className="w-3 h-3" />
                {formatTime(a.start_time)}
              </div>
              <p className="text-[10px] font-black text-white truncate">{a.title}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
