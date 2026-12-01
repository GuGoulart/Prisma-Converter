// Tema claro/escuro das páginas de erro (arquivo separado: a CSP não permite script inline)
document.documentElement.setAttribute("data-skin", matchMedia("(prefers-color-scheme: dark)").matches ? "mare" : "prisma");
