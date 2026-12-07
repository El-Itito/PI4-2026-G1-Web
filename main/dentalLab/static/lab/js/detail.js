// Mostra os campos certos consoante o resultado escolhido ao terminar uma etapa.
document.querySelectorAll("[data-outcome-form]").forEach((form) => {
  const update = () => {
    const outcome = form.querySelector('input[name="outcome"]:checked').value;
    form.querySelectorAll("[data-show]").forEach((box) => {
      box.hidden = box.dataset.show !== outcome;
    });
    const hold = form.querySelector('textarea[name="justification"]');
    if (hold) hold.required = outcome === "hold";
  };
  form.querySelectorAll('input[name="outcome"]').forEach((radio) => radio.addEventListener("change", update));
  update();
});
