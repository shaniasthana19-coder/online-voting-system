// Renders election cards for voter pages (dashboard + elections list).
function electionCards(elections, me) {
  if (!elections.length) return '<div class="empty">No elections yet. Check back later.</div>';
  const canVote = me.approvalStatus === 'approved';
  return '<div class="grid">' + elections.map((e) => `
    <article class="card">
      <div class="row between"><h3 style="margin:0">${esc(e.title)}</h3>${badge(e.status)}</div>
      <p class="muted">${esc(e.description || '')}</p>
      <p class="muted">${e.candidate_count} candidates</p>
      ${e.has_voted ? '<p style="color:var(--success);font-weight:600">✓ You have voted</p>' : ''}
      <div class="row">
        <a class="btn outline sm" href="/voter/candidates.html?id=${e.id}">View candidates</a>
        ${e.status === 'active' && !e.has_voted && canVote ? `<a class="btn sm" href="/voter/vote.html?id=${e.id}">Vote</a>` : ''}
        <a class="btn ghost sm" href="/voter/results.html?id=${e.id}">Results</a>
      </div>
    </article>`).join('') + '</div>';
}
