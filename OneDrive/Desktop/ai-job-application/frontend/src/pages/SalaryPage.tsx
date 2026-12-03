import { useState } from 'react';
import { BarChart3, MapPin, TrendingUp } from 'lucide-react';

export default function SalaryPage() {
  const [role, setRole] = useState('Junior Software Developer');
  const [province, setProvince] = useState('Gauteng');
  const baseRanges: Record<string, [number, number]> = {
    Gauteng: [18000, 28000],
    'Western Cape': [17000, 27000],
    'KwaZulu-Natal': [15000, 24000],
    'Eastern Cape': [14000, 22000],
    'National / Remote': [19000, 30000]
  };
  const [minimum, maximum] = baseRanges[province] || baseRanges.Gauteng;
  const roleAdjustment = /senior|lead/i.test(role) ? 1.25 : /data|developer|engineer/i.test(role) ? 1.08 : 1;
  const rangeMinimum = Math.round(minimum * roleAdjustment / 1000) * 1000;
  const rangeMaximum = Math.round(maximum * roleAdjustment / 1000) * 1000;
  const formatRand = (value: number) => `R${value.toLocaleString('en-ZA')}`;

  return (
    <div className="stack">
      <div className="page-header">
        <div><h1>South African Salary Intelligence</h1><p className="muted">Compare graduate, intern and entry-level salaries in ZAR, then prepare a realistic expectation.</p></div>
      </div>
      <div className="card grid2">
        <div className="field"><label>Role</label><input value={role} onChange={e => setRole(e.target.value)} /></div>
        <div className="field"><label>Province</label><select value={province} onChange={e => setProvince(e.target.value)}><option>Gauteng</option><option>Western Cape</option><option>KwaZulu-Natal</option><option>Eastern Cape</option><option>National / Remote</option></select></div>
      </div>
      <div className="stats-row">
        <div className="stat-chip"><strong>R12k–R18k</strong><span className="muted">Internship range</span></div>
        <div className="stat-chip"><strong>R18k–R28k</strong><span className="muted">Graduate / entry range</span></div>
        <div className="stat-chip"><strong>R25k–R35k</strong><span className="muted">Junior market range</span></div>
      </div>
      <div className="grid2">
        <div className="card stack"><h2><MapPin size={18} style={{ display: 'inline', marginRight: 8 }} />{province}</h2><div className="muted">Estimate for {role || 'selected role'}</div><div className="progress"><span style={{ width: '68%' }} /></div><p><strong>Typical range:</strong> {formatRand(rangeMinimum)}–{formatRand(rangeMaximum)} per month</p></div>
        <div className="card stack"><h2><TrendingUp size={18} style={{ display: 'inline', marginRight: 8 }} />Negotiation guidance</h2><ul className="muted"><li>Research the actual employer and role level.</li><li>Consider benefits, transport, leave and growth.</li><li>Ask for a range rather than one fixed number.</li><li>Do not claim salary benchmarks unless they are current and sourced.</li></ul></div>
      </div>
      <div className="warning"><BarChart3 size={16} style={{ verticalAlign: 'middle' }} /> Illustrative salary ranges. Confirm current market data before making an offer or application decision.</div>
    </div>
  );
}
