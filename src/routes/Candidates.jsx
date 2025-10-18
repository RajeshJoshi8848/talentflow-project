
import React, { useEffect, useState } from 'react';
import { FixedSizeList as List } from 'react-window';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { useNavigate } from 'react-router-dom';

const STAGES = ['applied','screen','tech','offer','hired','rejected'];

function CandidateRow({data, index, style}) {
  const arr = data.rows;
  const navigate = data.navigate;
  const c = arr[index];
  return (
    <div style={{...style, padding:'8px 12px', borderBottom:'1px solid #eee', display:'flex', justifyContent:'space-between'}}>
      <div>
        <div style={{fontWeight:600}}><a href={`/candidates/${c.id}`} onClick={(e)=>{e.preventDefault(); navigate(`/candidates/${c.id}`)}}>{c.name}</a></div>
        <div className="hint">{c.email}</div>
      </div>
      <div><span className="status">{c.stage}</span></div>
    </div>
  );
}

export default function Candidates() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);

  async function load() {
    const qs = new URLSearchParams({ page, pageSize, search, stage }).toString();
    const res = await fetch(`/candidates?${qs}`);
    const data = await res.json();
    setRows(data.data);
    setTotal(data.total);
  }
  useEffect(()=>{ load(); }, [page, pageSize, search, stage]);

  // Kanban
  const [board, setBoard] = useState({});
  useEffect(()=>{
    const by = Object.fromEntries(STAGES.map(s=> [s, []]));
    rows.forEach(c => by[c.stage].push(c));
    setBoard(by);
  }, [rows]);

  async function onDragEnd(result) {
    if (!result.destination) return;
    const [colFrom, idxFrom] = [result.source.droppableId, result.source.index];
    const [colTo, idxTo] = [result.destination.droppableId, result.destination.index];
    if (colFrom === colTo && idxFrom === idxTo) return;

    const srcList = Array.from(board[colFrom]);
    const dstList = Array.from(board[colTo]);
    const [moved] = srcList.splice(idxFrom,1);
    const newMoved = { ...moved, stage: colTo };
    dstList.splice(idxTo,0,newMoved);
    const next = { ...board, [colFrom]: srcList, [colTo]: dstList };
    setBoard(next);

    const resp = await fetch(`/candidates/${moved.id}`, { method:'PATCH', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ stage: colTo }) });
    if (!resp.ok) {
      alert('Move failed; rolling back');
      setBoard(board);
    }
  }

  return (
    <div className="row">
      <div className="col">
        <div className="card">
          <div style={{display:'flex', gap:8, alignItems:'center', justifyContent:'space-between'}}>
            <div style={{display:'flex', gap:8}}>
              <input className="input" placeholder="Search name/email" value={search} onChange={e=>setSearch(e.target.value)} />
              <select value={stage} onChange={e=>setStage(e.target.value)}>
                <option value="">All stages</option>
                {STAGES.map(s=> <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>Virtualized list ({total} total)</div>
          </div>

          <div style={{marginTop:8, border:'1px solid #eee', borderRadius:8}}>
            <List
              height={300}
              itemCount={rows.length}
              itemSize={56}
              itemData={{rows, navigate}}
              width={'100%'}
            >
              {CandidateRow}
            </List>
          </div>
        </div>
      </div>

      <div className="col">
        <div className="card">
          <h3>Kanban – move between stages</h3>
          <DragDropContext onDragEnd={onDragEnd}>
            <div className="row">
              {Object.keys(board).map((col)=> (
                <div className="col" key={col}>
                  <div className="stage">
                    <h4>{col}</h4>
                    <Droppable droppableId={col}>
                      {(provided)=>(
                        <div ref={provided.innerRef} {...provided.droppableProps}>
                          {board[col]?.map((c,idx)=> (
                            <Draggable key={c.id} draggableId={c.id} index={idx}>
                              {(p)=>(
                                <div ref={p.innerRef} {...p.draggableProps} {...p.dragHandleProps} className="card" style={{marginBottom:6}}>
                                  <div style={{fontWeight:600}}>{c.name}</div>
                                  <div className="hint">{c.email}</div>
                                </div>
                              )}
                            </Draggable>
                          ))}
                          {provided.placeholder}
                        </div>
                      )}
                    </Droppable>
                  </div>
                </div>
              ))}
            </div>
          </DragDropContext>
          <div className="hint" style={{marginTop:8}}>Tip: Drag candidates across columns to change stage. Uses optimistic UI with rollback on failure.</div>
        </div>
      </div>
    </div>
  );
}
