// Linhas de médicos dentistas: adicionar e remover.
(() => {
  const list = document.getElementById("dentists");
  const renumber = () => list.querySelectorAll(".cl-dentist-row > span").forEach((n, i) => (n.textContent = i + 1));
  list.addEventListener("click", (event) => {
    const button = event.target.closest(".js-remove");
    if (!button) return;
    button.closest(".cl-dentist-row").remove();
    renumber();
  });
  document.getElementById("add-dentist").addEventListener("click", () => {
    list.append(document.getElementById("dentist-template").content.cloneNode(true));
    renumber();
    list.querySelector(".cl-dentist-row:last-child input[name=dentist_name]").focus();
  });
})();
