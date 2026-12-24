/** Rend un groupe de boutons navigable aux flèches, en plus de la touche Tab. */
export function naviguerAuxFleches(groupe: HTMLElement): void {
  groupe.addEventListener('keydown', (evenement) => {
    const sens = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[evenement.key];
    if (!sens) return;
    const boutons = [...groupe.querySelectorAll<HTMLElement>('button:not(:disabled)')];
    const ici = boutons.indexOf(document.activeElement as HTMLElement);
    if (ici === -1 || boutons.length < 2) return;
    evenement.preventDefault();
    boutons[(ici + sens + boutons.length) % boutons.length]?.focus();
  });
}
