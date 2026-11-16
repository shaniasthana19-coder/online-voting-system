// Shared live-results renderer (voter results + admin vote counts).
// Polls every 7 seconds while the election is active and stops otherwise.
function startResults(electionId, container) {
  let timer = null;
  async function load() {
    try {
      const { data } = await api(`/elections/${electionId}/results`);
      container.innerHTML = renderResults(data);
      timer = data.election.status === 'active' ? setTimeout(load, 7000) : null;
    } catch (err) { showAlert(container, err.message); }
  }
  // Stop polling when the user leaves or hides the page.
  window.addEventListener('pagehide', () => clearTimeout(timer));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { clearTimeout(timer); timer = null; } else if (!timer) load();
  });
  load();
}

function renderResults(d) {
  const e = d.election;
  const sub = e.status === 'declared' ? 'Final results'
    : e.status === 'active' ? 'Provisional live results · updates every 7 seconds'
    : 'Voting closed · awaiting final declaration';
  let tags = `<span class="badge declared">Total votes: ${d.totalVotes}</span>`;
  if (d.winnerIds.length === 1) tags += ` <span class="badge approved">Winner: ${esc(d.candidates.find((c) => c.id === d.winnerIds[0]).name)}</span>`;
  if (d.isTie) tags += ` <span class="badge pending">${e.status === 'declared' ? 'Final result is a tie' : 'Currently tied for first'}</span>`;
  const rows = d.candidates.map((c) => `
    <div class="card candidate" style="align-items:center">${avatar(c.photoPath, c.name)}
      <div style="flex:1">
        <div class="row between"><b>${esc(c.name)}${d.winnerIds.includes(c.id) ? ' 🏆' : ''}</b><span class="muted">${c.votes} vote${c.votes === 1 ? '' : 's'} · ${c.percent}%</span></div>
        <div class="bar" role="progressbar" aria-valuenow="${c.percent}" aria-valuemin="0" aria-valuemax="100"><span style="width:${c.percent}%"></span></div>
      </div>
    </div>`).join('');
  return `<div class="row between"><h1>${esc(e.title)}</h1>${badge(e.status)}</div>
    <p class="subtitle">${sub}</p><div class="row" style="margin-bottom:16px">${tags}</div>
    ${d.totalVotes === 0 ? '<p class="muted">No votes have been cast yet.</p>' : ''}
    <div style="display:grid;gap:12px">${rows || '<div class="empty">No candidates in this election.</div>'}</div>`;
}
