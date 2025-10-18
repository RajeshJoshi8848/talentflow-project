
import React, { useEffect, useState } from 'react';
import { NavLink, Routes, Route } from 'react-router-dom';
import Jobs from './routes/Jobs.jsx';
import Candidates from './routes/Candidates.jsx';
import CandidateProfile from './routes/CandidateProfile.jsx';
import Assessments from './routes/Assessments.jsx';

export default function App() {
  const [online, setOnline] = useState(true);
  useEffect(()=>{
    const t = setInterval(()=> setOnline(navigator.onLine), 3000);
    return ()=> clearInterval(t);
  },[]);

  return (
    <div className="container">
      <header>
        <div style={{display:'flex', alignItems:'center', gap:12}}>
          <h2 style={{margin:0}}>TALENTFLOW</h2>
          <span className="pill"><span style={{width:8,height:8,borderRadius:999,background:online?'#22c55e':'#ef4444',display:'inline-block'}}/> {online?'Online':'Offline (using IndexedDB)'}</span>
        </div>
        <nav>
          <NavLink to="/" end className={({isActive})=> isActive?'active':''}>Jobs</NavLink>
          <NavLink to="/candidates" className={({isActive})=> isActive?'active':''}>Candidates</NavLink>
          <NavLink to="/assessments" className={({isActive})=> isActive?'active':''}>Assessments</NavLink>
          <a href="https://vitejs.dev" target="_blank" rel="noreferrer" style={{opacity:0.6}}>Help</a>
        </nav>
      </header>

      <Routes>
        <Route path="/" element={<Jobs/>} />
        <Route path="/jobs/:jobId" element={<Jobs/>} />
        <Route path="/candidates" element={<Candidates/>} />
        <Route path="/candidates/:id" element={<CandidateProfile/>} />
        <Route path="/assessments" element={<Assessments/>} />
        <Route path="/assessments/:jobId" element={<Assessments/>} />
      </Routes>
    </div>
  );
}
