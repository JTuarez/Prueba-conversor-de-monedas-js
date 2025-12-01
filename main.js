const API_URL = "https://mindicador.cl/api";
const montoInput = document.querySelector("#monto");
const monedaSelect = document.querySelector("#moneda");
const btnBuscar = document.querySelector("#btnBuscar");
const resultadoTexto = document.querySelector("#resultado");
const errorTexto = document.querySelector("#error");
const ctx = document.querySelector("#myChart");

let chartInstance = null; // Para guardar el gráfico y poder destruirlo luego

// ------------------------
// 1) Obtener tipos de cambio y llenar el select
//    Requisito 1 y 3
// ------------------------
async function obtenerIndicadores() {
  try {
    errorTexto.textContent = "";

    const res = await fetch(API_URL);
    if (!res.ok) throw new Error("Error HTTP: " + res.status);

    const data = await res.json();
    poblarSelect(data);
    return data;
  } catch (error) {
    // Si falla la API online, usamos el archivo local mindicador.json (versión offline)
    errorTexto.textContent =
      "Hubo un problema con la API, se usarán datos locales. Detalle: " +
      error.message;

    const resLocal = await fetch("./mindicador.json");
    const dataLocal = await resLocal.json();
    poblarSelect(dataLocal);
    return dataLocal;
  }
}

// Llena el select con algunas monedas (Dólar, Euro, UF por ejemplo)
function poblarSelect(data) {
  // Limpiamos por si se vuelve a llamar
  monedaSelect.innerHTML = "";

  const opciones = [
    { codigo: "dolar", nombre: data.dolar.nombre },
    { codigo: "euro", nombre: data.euro.nombre },
    { codigo: "uf", nombre: data.uf.nombre },
  ];

  opciones.forEach((op) => {
    const option = document.createElement("option");
    option.value = op.codigo;
    option.textContent = op.nombre;
    monedaSelect.appendChild(option);
  });
}

// ------------------------
// 2) Calcular conversión
//    Requisito 2 y 3
// ------------------------
async function manejarBusqueda() {
  const monto = Number(montoInput.value);
  if (!monto || monto <= 0) {
    resultadoTexto.textContent = "Resultado: -";
    errorTexto.textContent = "Ingresa un monto válido en pesos.";
    return;
  }

  const codigoMoneda = monedaSelect.value;

  try {
    errorTexto.textContent = "";

    // Obtenemos los indicadores (online o local)
    const data = await obtenerIndicadores();
    const indicador = data[codigoMoneda];

    if (!indicador) {
      throw new Error("No se encontró el indicador seleccionado.");
    }

    const valorMonedaEnPesos = indicador.valor; // Ej: 907.82 para el dólar :contentReference[oaicite:2]{index=2}
    const resultado = monto / valorMonedaEnPesos;

    resultadoTexto.textContent = `Resultado: $${resultado.toFixed(2)}`;

    // Luego de calcular, dibujamos el gráfico de los últimos 10 días
    await renderizarGrafico(codigoMoneda, indicador.nombre);
  } catch (error) {
    errorTexto.textContent =
      "Ocurrió un problema al convertir: " + error.message;
  }
}

// ------------------------
// 3) Gráfico últimos 10 días
//    Requisito 5
// ------------------------
async function obtenerHistorial(moneda) {
  // https://mindicador.cl/api/dolar, /euro, /uf, etc.
  const res = await fetch(`${API_URL}/${moneda}`);
  if (!res.ok) throw new Error("Error obteniendo historial: " + res.status);
  const data = await res.json();
  return data.serie; // Arreglo de valores diarios (fecha, valor)
}

async function renderizarGrafico(codigoMoneda, nombreMoneda) {
  try {
    const serie = await obtenerHistorial(codigoMoneda);

    // Tomamos solo los últimos 10 registros
    const ultimos10 = serie.slice(0, 10).reverse(); // invertimos para que queden de antiguo a más reciente

    const labels = ultimos10.map((punto) =>
      new Date(punto.fecha).toLocaleDateString("es-CL")
    );
    const datos = ultimos10.map((punto) => punto.valor);

    // Si ya hay un gráfico dibujado, lo destruimos para evitar errores
    if (chartInstance) {
      chartInstance.destroy();
    }

    chartInstance = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: `Historial últimos 10 días - ${nombreMoneda}`,
            data: datos,
            borderWidth: 1,
          },
        ],
      },
      options: {
        responsive: true,
        scales: {
          y: {
            beginAtZero: false,
          },
        },
      },
    });
  } catch (error) {
    errorTexto.textContent =
      "No se pudo cargar el historial para el gráfico: " + error.message;
  }
}

// ------------------------
// 4) Eventos
// ------------------------
btnBuscar.addEventListener("click", manejarBusqueda);

// Al cargar la página, traemos los indicadores (solo para llenar el select)
obtenerIndicadores();
