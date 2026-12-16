'use strict';

const demoSteps = [
  ['search', '1. Rechercher les textes', 'Ouvrez Détails sur un texte. Examinez sa source et les informations à compléter.'],
  ['watches', '2. Choisir ce qui est suivi', 'La veille Ressource en eau suit le projet hydrogène. Depuis la recherche, le bouton Suivre permet d’ajouter un texte à une liste.'],
  ['sources', '3. Détecter une évolution', 'Cliquez sur Simuler une collecte. Une évolution fictive liée à une veille active passe dans Validation.'],
  ['reviews', '4. Relire avant diffusion', 'Ouvrez la nouvelle synthèse, vérifiez la référence, puis validez le texte proposé.'],
  ['reviews', '5. Préparer le rapport', 'Choisissez Préparer une synthèse, puis une veille dans le sélecteur. Exportez le rapport Word. La version anglaise et l’aperçu Outlook illustrent le BC2.']
];
let demoStep = -1;
let reportWatch = '';
let reportPeriod = 'current';
const initialDocCount = docs.length;

function projectGaps(project) {
  const gaps = [];
  if (!project.city || project.city.includes('à préciser')) gaps.push('localisation');
  if (!project.capacity || project.capacity === 'À préciser') gaps.push('capacité');
  if (!project.year || project.year === 'À préciser') gaps.push('année de mise en service');
  if (project.topics.includes('Eau')) gaps.push('volumes de prélèvement et de rejet');
  gaps.push('classement de l’installation');
  return gaps.join(', ');
}

function reportScopeName() {
  return state.watches.find(w => w.id === reportWatch)?.name
    || (reportLang === 'en' ? 'All watchlists' : 'Toutes les veilles');
}

function showDemoStep(step) {
  demoStep = step;
  if (step < 0 || step >= demoSteps.length) { demoStep = -1; go('home'); return; }
  if (step === 0) { activeProject = 'p1'; resultTopic = 'Tous les thèmes'; resultQuery = ''; }
  if (step === 3) reviewTab = 'pending';
  go(demoSteps[step][0]);
}

function demoBanner() {
  if (demoStep < 0) return '';
  const [, title, instruction] = demoSteps[demoStep];
  return `<section class="demo-tour" aria-label="Visite guidée"><div><strong>BC1 · ${title}</strong><p>${instruction}</p></div><div class="inline-actions">${demoStep ? btn('Précédent','tour-prev') : ''}${btn(demoStep === 4 ? 'Terminer' : 'Suivant','tour-next','arrow','primary')}${link('Quitter','tour-exit')}</div></section>`;
}

function demoCollect() {
  state.lastSync = new Date().toLocaleTimeString('fr-FR', { hour:'2-digit', minute:'2-digit' });
  const events = [['water','Ressource en eau'], ['ied','Émissions industrielles'], ['bio','Biodiversité']];
  let created = 0;
  for (const [id, name] of events) {
    const doc = getDoc(id);
    const watches = state.watches.filter(w => w.active && (w.docs.includes(id) || w.topics.includes(doc.topic)));
    if (!watches.length || state.reviews.some(r => r.id === 'simulation-'+id)) continue;
    state.reviews.unshift({
      id:'simulation-'+id, doc:id, title:name+' : évolution simulée', event:'Modification',
      state:'pending', date:'À l’instant', old:'Note de veille précédente.',
      next:'Vérifier les dispositions pertinentes à partir de la source officielle.',
      summary:'Le scénario signale une évolution fictive sur ce thème. Vérifier le texte officiel et examiner le lien avec les installations concernées.',
      author:'Scénario de démonstration', watchIds:watches.map(w => w.id)
    });
    created++;
  }
  save(); render();
  toast(created ? `${created} évolution(s) à relire dans Validation.` : 'Aucune nouvelle évolution simulée pour les veilles actives.');
}

function reviewSource(review) {
  if (!review.proposalUrl && !review.referenceId) return getDoc(review.doc);
  return {
    id:review.referenceId || 'reference-'+review.id, title:review.title, ref:review.title,
    url:review.proposalUrl, topic:review.proposalTopic || getDoc(review.doc).topic,
    source:'Référence proposée', scope:'À confirmer', kind:'Référence', summary:review.summary,
    reason:'Référence ajoutée par un contributeur.', status:'À examiner', tag:'blue',
    published:'À vérifier', date:'Date à vérifier', phase:'À vérifier', article:'Lien fourni par le contributeur'
  };
}

function acceptReference(review) {
  if (!review.proposalUrl) return;
  const reference = reviewSource(review);
  review.referenceId = reference.id;
  if (!docs.some(doc => doc.id === reference.id)) docs.push(reference);
}

function approvedReports() {
  return state.reviews.filter(review => {
    if (review.state !== 'approved' || review.proposalUrl) return false;
    if (reportLang === 'en' && !review.summaryEn) return false;
    if ((review.id === 'r3' ? 'previous' : 'current') !== reportPeriod) return false;
    if (!reportWatch) return true;
    if (review.watchIds) return review.watchIds.includes(reportWatch);
    return state.watches.find(w => w.id === reportWatch)?.docs.includes(review.doc);
  });
}

function reportPeriodLabel() {
  if (reportLang === 'en') return reportPeriod === 'previous' ? '2–8 November 2026' : '9–15 November 2026';
  return reportPeriod === 'previous' ? 'du 2 au 8 novembre 2026' : 'du 9 au 15 novembre 2026';
}

function reportScopePicker() {
  return `<div class="field section-space"><label for="report-scope">Périmètre du rapport</label><select id="report-scope"><option value="">Toutes les veilles</option>${state.watches.map(w => `<option value="${esc(w.id)}" ${reportWatch === w.id ? 'selected' : ''}>${esc(w.name)}</option>`).join('')}</select><label for="report-period">Période du scénario</label><select id="report-period"><option value="current" ${reportPeriod === "current" ? "selected" : ""}>9–15 novembre 2026</option><option value="previous" ${reportPeriod === "previous" ? "selected" : ""}>2–8 novembre 2026</option></select></div>`;
}

for (const r of state.reviews) {
  if (r.id === 'r3' && r.summary === initial.reviews.find(x=>x.id==='r3').summary && !r.summaryEn) {
    r.summaryEn = englishSummary(getDoc(r.doc));
  }
  if (r.state === 'approved') acceptReference(r);
}

document.addEventListener('change', event => {
  if (event.target.id === 'report-scope') reportWatch = event.target.value;
  else if (event.target.id === 'report-period') reportPeriod = event.target.value;
  else return;
  reportModal();
});
