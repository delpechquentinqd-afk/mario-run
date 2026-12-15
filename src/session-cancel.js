/* V131.61 — une confirmation n'annule que le brouillon pour lequel elle a été ouverte. */
function v161CancelSession(){
  const c=cls(),draft=c?.draft;
  if(!draft)return toast('Aucune saisie de séance à annuler.');
  ask('Annuler la saisie ?', 'Les résultats saisis pour cette séance seront perdus.', 'Annuler la séance',()=>{
    if(cls()!==c||c.draft!==draft)return toast('La classe ou la séance a changé. Aucune saisie n’a été annulée.');
    c.draft=null;save();render();
  },true);
}
