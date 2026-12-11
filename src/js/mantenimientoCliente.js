document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("formExpedienteCliente");
  if (!form) return;

  const $ = window.jQuery;
  const limitInput = document.getElementById("limite_credito");
  const modalForm = document.getElementById("formModalGarante");
  const modal = document.getElementById("modalNuevoGaranteRapido");
  const searchModal = document.getElementById("modalBuscarGarante");
  const phones = [];
  const relatives = [];
  const references = [];
  const guarantors = [];
  let submitAttempted = false;
  let guarantorSearchResults = [];

  const fields = {
    personal: [
      "tipos_documentos_id",
      "numero_documento",
      "nombres_cliente",
      "apellidos_clientes",
      "fecha_nacimiento",
      "estado_civil",
      "nacionalidades_id",
      "direccion",
    ],
    clientPersonal: ["correo"],
    clientOptionalPersonal: ["referencia_direccion"],
    employment: [
      "empresa",
      "cargo",
      "tiempo_laborando",
      "sueldo",
      "telefono_empresa",
      "direccion_empresa",
    ],
  };

  function value(id) {
    return document.getElementById(id).value.trim();
  }

  function isClient() {
    return document.getElementById("perfilCliente").checked;
  }

  function setFieldValidity(element, valid, shouldShow) {
    if (!element || element.disabled) return valid;
    if (shouldShow) {
      element.classList.toggle("is-valid", valid);
      element.classList.toggle("is-invalid", !valid);
    } else {
      element.classList.remove("is-valid", "is-invalid");
    }
    return valid;
  }

  function validateInput(element, required, shouldShow) {
    if (!element || element.disabled) return true;
    const raw = element.value.trim();
    let valid = !required || raw !== "";

    if (valid && raw !== "" && element.type === "email") {
      valid = element.validity.valid;
    }
    if (valid && raw !== "" && element.classList.contains("documento")) {
      const selectorId = element.id === "numero_documento"
        ? "tipos_documentos_id"
        : "modal_garante_tipos_documentos_id";
      const selector = document.getElementById(selectorId);
      const selectedOption = selector.options[selector.selectedIndex];
      valid = documentoValido(raw, selectedOption ? selectedOption.text.trim() : "");
    }
    if (valid && raw !== "" && element.classList.contains("solo-letras")) {
      valid = nombreValido(raw);
    }
    if (valid && raw !== "" && element.classList.contains("solo-numeros")) {
      valid = numeroValido(raw);
    }
    if (valid && raw !== "" && element.type === "number") {
      valid =
        element.validity.valid &&
        Number.isFinite(Number(raw)) &&
        Number(raw) >= Number(element.min || 0);
    }
    if (valid && raw !== "" && element.classList.contains("telefono")) {
      valid = validarTelefono(raw);
    }
    if (valid && element.id === "tiempo_laborando") {
      const year = Number(raw);
      valid = year >= 1960 && year <= new Date().getFullYear();
    }
    if (valid && element.id === "limite_credito") {
      valid = Number(raw.replace(/,/g, "")) > 0;
    }
    return setFieldValidity(element, valid, shouldShow);
  }

  function validateFields(ids, required, shouldShow) {
    return ids.reduce(function (valid, id) {
      const element = document.getElementById(id);
      return validateInput(element, required, shouldShow) && valid;
    }, true);
  }

  function updateTabState(buttonId, valid, enabled) {
    const button = document.getElementById(buttonId);
    if (!button) return;
    const showState = submitAttempted && enabled;
    const invalid = showState && !valid;
    button.classList.toggle("text-danger", invalid);
    button.classList.toggle("border-danger", invalid);
    button.classList.toggle("text-success", showState && valid);
    button.setAttribute("aria-invalid", invalid ? "true" : "false");
    button.title = invalid ? "Falta completar esta sección" : "";
  }

  function validatePhoneTab(show) {
    const number = document.getElementById("tmp_numero_telefono");
    const stagedNumber = number.value.trim();
    const savedPhoneValid =
      phones.length > 0 &&
      phones.filter((phone) => phone.principal).length === 1 &&
      phones.every((phone) => validarTelefono(phone.numero));
    const stagedPhoneValid =
      stagedNumber === "" ||
      (validarTelefono(stagedNumber) &&
        !phones.some((phone) => phone.numero === stagedNumber));
    const valid = savedPhoneValid || (phones.length === 0 && stagedPhoneValid && stagedNumber !== "");
    const phoneTabIsActive = document.getElementById("tab-telefonos").classList.contains("active");
    setFieldValidity(
      number,
      validarTelefono(stagedNumber) && !phones.some((phone) => phone.numero === stagedNumber),
      (show || phoneTabIsActive) && stagedNumber !== "",
    );
    updateTabState("tab-telefonos-btn", valid, true);
    return valid;
  }

  function validateReferenceTab() {
    if (!isClient()) {
      updateTabState("tab-referencias-btn", true, false);
      return true;
    }
    const optionalGroups = [
      {
        ids: ["tmp_fam_nombre", "tmp_fam_parentesco", "tmp_fam_telefono", "tmp_fam_direccion"],
        phoneIndex: 2,
      },
      {
        ids: ["tmp_ref_nombre", "tmp_ref_telefono"],
        phoneIndex: 1,
      },
    ];
    let valid = true;
    optionalGroups.forEach(function (group) {
      const ids = group.ids;
      const inputs = ids.map((id) => document.getElementById(id));
      const values = inputs.map((input) => input.value.trim());
      const hasDraft = values.some(Boolean);
      const groupValid =
        !hasDraft ||
        (values.every(Boolean) && validarTelefono(values[group.phoneIndex]));
      inputs.forEach(function (input, index) {
        const fieldValid =
          values[index] !== "" &&
          (index !== group.phoneIndex || validarTelefono(values[index]));
        setFieldValidity(input, fieldValid, submitAttempted || hasDraft);
      });
      valid = groupValid && valid;
    });
    updateTabState("tab-referencias-btn", valid, isClient());
    return valid;
  }

  function validateGuarantorTab() {
    const valid = !isClient() || guarantors.length > 0;
    updateTabState("tab-garantes-btn", valid, isClient());
    return valid;
  }

  function validateMainForm(show) {
    const client = isClient();
    const personalValid =
      validateFields(fields.personal, true, show) &&
      validateFields(fields.clientPersonal, client, show) &&
      validateFields(fields.clientOptionalPersonal, false, show);
    const employmentValid = validateFields(fields.employment, true, show);
    const creditValid = client
      ? validateInput(limitInput, true, show)
      : true;
    const phoneValid = validatePhoneTab(show);
    const referencesValid = validateReferenceTab();
    const guarantorValid = validateGuarantorTab();

    updateTabState("tab-personales-btn", personalValid, true);
    updateTabState("tab-laboral-btn", employmentValid, true);

    return (
      personalValid &&
      employmentValid &&
      creditValid &&
      phoneValid &&
      referencesValid &&
      guarantorValid
    );
  }

  function showFirstInvalidTab() {
    const tabs = [
      ["tab-personales-btn", fields.personal.concat(isClient() ? fields.clientPersonal : [])],
      ["tab-telefonos-btn", []],
      ["tab-laboral-btn", fields.employment],
      ["tab-referencias-btn", []],
      ["tab-garantes-btn", []],
    ];
    const invalidTab = tabs.find(function (tab) {
      const button = document.getElementById(tab[0]);
      return button && !button.closest(".nav-item").classList.contains("d-none") &&
        button.getAttribute("aria-invalid") === "true";
    });
    if (invalidTab) {
      bootstrap.Tab.getOrCreateInstance(document.getElementById(invalidTab[0])).show();
      const firstInvalid = invalidTab[1]
        .map((id) => document.getElementById(id))
        .find((element) => element && element.classList.contains("is-invalid"));
      if (firstInvalid) firstInvalid.focus();
      else if (invalidTab[0] === "tab-telefonos-btn") {
        document.getElementById("tmp_numero_telefono").focus();
      }
    }
  }

  function setProfile() {
    const client = isClient();
    const activeOptionalPane = document.querySelector("#tab-referencias.active, #tab-garantes.active");
    if (!client && activeOptionalPane) {
      bootstrap.Tab.getOrCreateInstance(document.getElementById("tab-personales-btn")).show();
    }
    document.getElementById("contenedorLimiteCredito").classList.toggle("d-none", !client);
    limitInput.disabled = !client;
    limitInput.required = client;
    document.querySelectorAll(".solo-cliente").forEach(function (item) {
      item.classList.toggle("d-none", !client);
    });
    document.querySelectorAll("#tab-referencias input, #tab-referencias select, #tab-referencias textarea, #tab-garantes input, #tab-garantes select, #tab-garantes textarea, #tab-garantes button").forEach(function (element) {
      element.disabled = !client;
    });
    document.querySelectorAll(".solo-garante").forEach(function (item) {
      item.classList.toggle("d-none", client);
    });
    document.querySelectorAll(".req-cliente").forEach(function (item) {
      item.classList.toggle("d-none", !client);
    });
    fields.clientPersonal.forEach(function (id) {
      const element = document.getElementById(id);
      element.disabled = !client;
      element.required = client;
      if (!client) element.classList.remove("is-valid", "is-invalid");
    });
    fields.clientOptionalPersonal.forEach(function (id) {
      const element = document.getElementById(id);
      element.disabled = !client;
      if (!client) element.classList.remove("is-valid", "is-invalid");
    });
    fields.employment.forEach(function (id) {
      document.getElementById(id).required = true;
    });
    validateMainForm(submitAttempted);
  }

  function createCell(row, text) {
    const cell = row.insertCell();
    cell.textContent = text;
    return cell;
  }

  function addRemoveButton(row, onClick) {
    const cell = row.insertCell();
    cell.className = "text-center";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-outline-danger btn-sm";
    button.innerHTML = '<i class="fa-solid fa-trash"></i>';
    button.setAttribute("aria-label", "Quitar registro");
    button.addEventListener("click", onClick);
    cell.appendChild(button);
  }

  function renderPhones() {
    const body = document.querySelector("#tablaTelefonos tbody");
    body.replaceChildren();
    phones.forEach(function (phone, index) {
      const row = body.insertRow();
      createCell(row, phone.tipo);
      createCell(row, phone.numero);
      const principal = row.insertCell();
      principal.className = "text-center";
      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "telefono_principal";
      radio.checked = phone.principal;
      radio.setAttribute("aria-label", "Teléfono principal");
      radio.addEventListener("change", function () {
        phones.forEach((item, itemIndex) => {
          item.principal = itemIndex === index;
        });
        renderPhones();
        validatePhoneTab(true);
      });
      principal.appendChild(radio);
      addRemoveButton(row, function () {
        phones.splice(index, 1);
        renderPhones();
        validatePhoneTab(submitAttempted);
      });
    });
    document.getElementById("badgeTelefonos").textContent = phones.length;
    validatePhoneTab(submitAttempted);
  }

  function renderRelatives() {
    const body = document.querySelector("#tablaFamiliares tbody");
    body.replaceChildren();
    relatives.forEach(function (relative, index) {
      const row = body.insertRow();
      createCell(row, relative.nombre);
      createCell(row, relative.parentesco);
      createCell(row, relative.telefono);
      createCell(row, relative.direccion);
      createCell(row, relative.cercano ? "Sí" : "No");
      addRemoveButton(row, function () {
        relatives.splice(index, 1);
        renderRelatives();
      });
    });
  }

  function renderReferences() {
    const body = document.querySelector("#tablaReferencias tbody");
    body.replaceChildren();
    references.forEach(function (reference, index) {
      const row = body.insertRow();
      createCell(row, reference.nombre);
      createCell(row, reference.telefono);
      addRemoveButton(row, function () {
        references.splice(index, 1);
        renderReferences();
      });
    });
  }

  function renderGuarantors() {
    const body = document.querySelector("#tablaGarantes tbody");
    body.replaceChildren();
    guarantors.forEach(function (guarantor, index) {
      const row = body.insertRow();
      createCell(row, guarantor.documento);
      createCell(row, guarantor.nombre);
      createCell(row, guarantor.telefono || "—");
      createCell(row, guarantor.fecha_asignacion || "Pendiente de guardar");
      addRemoveButton(row, function () {
        guarantors.splice(index, 1);
        renderGuarantors();
        validateGuarantorTab(submitAttempted);
      });
    });
    document.getElementById("badgeGarantes").textContent = guarantors.length;
    validateGuarantorTab(submitAttempted);
  }

  function addPhone(phone, shouldRender) {
    const number = String(phone.numero).replace(/\D/g, "");
    if (!validarTelefono(number) || phones.some((item) => item.numero === number)) {
      return false;
    }
    const makePrincipal = phone.principal || phones.length === 0;
    if (makePrincipal) phones.forEach((item) => (item.principal = false));
    phones.push({
      tipo: phone.tipo,
      numero: number,
      principal: makePrincipal,
    });
    if (shouldRender !== false) renderPhones();
    return true;
  }

  function addPendingPhone() {
    const numberInput = document.getElementById("tmp_numero_telefono");
    const number = numberInput.value.trim();
    if (!number) return true;
    const added = addPhone({
      tipo: document.getElementById("tmp_tipo_telefono").value,
      numero: number,
      principal: document.getElementById("tmp_principal_telefono").checked,
    }, false);
    if (!added) return false;
    numberInput.value = "";
    return true;
  }

  function addPendingOptionalRows() {
    const familyIds = ["tmp_fam_nombre", "tmp_fam_parentesco", "tmp_fam_telefono", "tmp_fam_direccion"];
    const familyValues = familyIds.map(value);
    if (familyValues.some(Boolean)) {
      if (!familyValues.every(Boolean) || !nombreValido(familyValues[0]) || !validarTelefono(familyValues[2])) return false;
      relatives.push({
        nombre: familyValues[0],
        parentesco: familyValues[1],
        telefono: familyValues[2],
        direccion: familyValues[3],
        cercano: document.getElementById("tmp_fam_cercano").checked,
      });
      familyIds.forEach((id) => (document.getElementById(id).value = ""));
    }

    const referenceIds = ["tmp_ref_nombre", "tmp_ref_telefono"];
    const referenceValues = referenceIds.map(value);
    if (referenceValues.some(Boolean)) {
      if (!referenceValues.every(Boolean) || !nombreValido(referenceValues[0]) || !validarTelefono(referenceValues[1])) return false;
      references.push({ nombre: referenceValues[0], telefono: referenceValues[1] });
      referenceIds.forEach((id) => (document.getElementById(id).value = ""));
    }
    return true;
  }

  document.getElementById("btnAgregarTelefono").addEventListener("click", function () {
    const numberInput = document.getElementById("tmp_numero_telefono");
    const number = numberInput.value.trim();
    const valid = validarTelefono(number);
    setFieldValidity(numberInput, valid, true);
    if (!valid) return;
    const checkbox = document.getElementById("tmp_principal_telefono");
    if (!addPhone({
      tipo: document.getElementById("tmp_tipo_telefono").value,
      numero: number,
      principal: checkbox.checked,
    })) {
      setFieldValidity(numberInput, false, true);
      return;
    }
    numberInput.value = "";
    checkbox.checked = phones.length === 0;
  });

  document.getElementById("btnAgregarFamiliar").addEventListener("click", function () {
    const ids = ["tmp_fam_nombre", "tmp_fam_parentesco", "tmp_fam_telefono", "tmp_fam_direccion"];
    const values = ids.map(value);
    const valid = values.every(Boolean) && nombreValido(values[0]) && validarTelefono(values[2]);
    ids.forEach(function (id, index) {
      const fieldValid = Boolean(values[index]) && (index !== 2 || validarTelefono(values[index]));
      setFieldValidity(document.getElementById(id), fieldValid, true);
    });
    if (!valid) return;
    relatives.push({
      nombre: values[0],
      parentesco: values[1],
      telefono: values[2],
      direccion: values[3],
      cercano: document.getElementById("tmp_fam_cercano").checked,
    });
    ids.forEach((id) => (document.getElementById(id).value = ""));
    renderRelatives();
  });

  document.getElementById("btnAgregarReferencia").addEventListener("click", function () {
    const ids = ["tmp_ref_nombre", "tmp_ref_telefono"];
    const values = ids.map(value);
    const valid = values.every(Boolean) && nombreValido(values[0]) && validarTelefono(values[1]);
    ids.forEach(function (id, index) {
      const fieldValid = Boolean(values[index]) && (index !== 1 || validarTelefono(values[index]));
      setFieldValidity(document.getElementById(id), fieldValid, true);
    });
    if (!valid) return;
    references.push({ nombre: values[0], telefono: values[1] });
    ids.forEach((id) => (document.getElementById(id).value = ""));
    renderReferences();
  });

  function populateSelect(select, rows, idField, labelField) {
    select.replaceChildren(new Option("Seleccione...", ""));
    rows.forEach(function (row) {
      select.add(new Option(row[labelField], row[idField]));
    });
  }

  function loadCatalogs() {
    return $.getJSON("../ajax/Clientes.php", { getCatalogosCliente: 1 }).then(function (response) {
      populateSelect(document.getElementById("tipos_documentos_id"), response.documentos, "id_tipo_documento", "nombre_documento");
      populateSelect(document.getElementById("nacionalidades_id"), response.nacionalidades, "id_nacionalidad", "descripcion_nacionalidad");
      populateSelect(document.getElementById("modal_garante_tipos_documentos_id"), response.documentos, "id_tipo_documento", "nombre_documento");
      populateSelect(document.getElementById("modal_garante_nacionalidades_id"), response.nacionalidades, "id_nacionalidad", "descripcion_nacionalidad");
    });
  }

  function loadExisting() {
    const id = Number(document.getElementById("id_cliente").value);
    if (!id) return Promise.resolve();
    return $.getJSON("../ajax/Clientes.php", { getDetalleCliente: 1, idCliente: id }).then(function (response) {
      if (response.status !== "ok") throw new Error(response.message || "No se pudo cargar el expediente.");
      const client = response.cliente;
      document.getElementById(client.limite_credito === null ? "perfilGarante" : "perfilCliente").checked = true;
      [
        "tipos_documentos_id",
        "numero_documento",
        "nombres_cliente",
        "apellidos_clientes",
        "fecha_nacimiento",
        "estado_civil",
        "nacionalidades_id",
        "correo",
        "direccion",
        "referencia_direccion",
        "estado",
      ].forEach(function (idField) {
        const element = document.getElementById(idField);
        if (element && client[idField] !== undefined && client[idField] !== null) {
          element.value = client[idField];
        }
      });
      validarTipoDocumento(
        document.getElementById("numero_documento"),
        document.getElementById("tipos_documentos_id"),
      );
      limitInput.value = client.limite_credito === null ? "" : client.limite_credito;

      if (response.empresa) {
        fields.employment.forEach(function (idField) {
          const element = document.getElementById(idField);
          if (element && response.empresa[idField] !== undefined) {
            element.value = idField === "telefono_empresa"
              ? String(response.empresa[idField]).replace(/\D/g, "")
              : response.empresa[idField];
          }
        });
      }
      response.telefonos.forEach((phone) => addPhone({
        tipo: phone.tipo_telefono,
        numero: phone.numero,
        principal: Number(phone.principal) === 1,
      }, false));
      relatives.push(...response.familiares.map((item) => ({
        nombre: item.nombre,
        parentesco: item.parentesco,
        telefono: String(item.telefono).replace(/\D/g, ""),
        direccion: item.direccion,
        cercano: Number(item.cercano) === 1,
      })));
      references.push(...response.referencias.map((item) => ({
        nombre: item.nombre,
        telefono: String(item.telefono).replace(/\D/g, ""),
      })));
      guarantors.push(...response.garantes.map((item) => ({
        id: Number(item.id_garante),
        documento: item.numero_documento,
        nombre: item.nombre_completo,
        telefono: item.telefono,
        fecha_asignacion: item.fecha_asignacion,
      })));
      renderPhones();
      renderRelatives();
      renderReferences();
      renderGuarantors();
    });
  }

  function renderGuarantorSearch(rows) {
    const body = document.querySelector("#dtGarantesExistentes tbody");
    body.replaceChildren();
    rows.forEach(function (guarantor) {
      if (guarantors.some((item) => item.id === Number(guarantor.id_cliente))) return;
      const row = body.insertRow();
      createCell(row, guarantor.numero_documento);
      createCell(row, guarantor.nombres_cliente);
      createCell(row, guarantor.apellidos_clientes);
      createCell(row, guarantor.telefono || "—");
      createCell(row, Number(guarantor.es_cliente) === 1 ? "Cliente" : "Solo garante");
      const action = row.insertCell();
      const button = document.createElement("button");
      button.type = "button";
      button.className = "btn btn-primary btn-sm";
      button.textContent = "Asociar";
      button.addEventListener("click", function () {
        guarantors.push({
          id: Number(guarantor.id_cliente),
          documento: guarantor.numero_documento,
          nombre: guarantor.nombres_cliente + " " + guarantor.apellidos_clientes,
          telefono: guarantor.telefono,
        });
        renderGuarantors();
        bootstrap.Modal.getOrCreateInstance(searchModal).hide();
        renderGuarantorSearch(guarantorSearchResults);
      });
      action.appendChild(button);
    });
  }

  function searchGuarantors() {
    return $.getJSON("../ajax/Clientes.php", {
      buscarGarantes: 1,
      termino: document.getElementById("buscarGaranteTexto").value.trim(),
      excluir: document.getElementById("id_cliente").value,
    }).then(function (response) {
      guarantorSearchResults = response.data || [];
      renderGuarantorSearch(guarantorSearchResults);
    });
  }

  document.getElementById("buscarGaranteTexto").addEventListener("input", searchGuarantors);
  searchModal.addEventListener("shown.bs.modal", searchGuarantors);

  modalForm.addEventListener("submit", function (event) {
    event.preventDefault();
    modalForm.classList.add("was-validated");
    const required = Array.from(modalForm.querySelectorAll("[required]"));
    let valid = true;
    required.forEach(function (element) {
      valid = validateInput(element, true, true) && valid;
    });
    if (!valid || !modalForm.checkValidity()) {
      const activeInvalid = modalForm.querySelector(".is-invalid");
      if (activeInvalid) {
        const pane = activeInvalid.closest(".tab-pane");
        const button = pane && document.querySelector('[data-bs-target="#' + pane.id + '"]');
        if (button) bootstrap.Tab.getOrCreateInstance(button).show();
        activeInvalid.focus();
      }
      return;
    }

    const data = {
      tipos_documentos_id: document.getElementById("modal_garante_tipos_documentos_id").value,
      numero_documento: documentoNormalizado(
        document.getElementById("modal_garante_numero_documento"),
        document.getElementById("modal_garante_tipos_documentos_id"),
      ),
      telefono: document.getElementById("modal_garante_telefono").value.trim(),
      tipo_telefono: document.getElementById("modal_garante_tipo_telefono").value,
      nombres_cliente: document.getElementById("modal_garante_nombres_cliente").value.trim(),
      apellidos_clientes: document.getElementById("modal_garante_apellidos_clientes").value.trim(),
      fecha_nacimiento: document.getElementById("modal_garante_fecha_nacimiento").value,
      estado_civil: document.getElementById("modal_garante_estado_civil").value,
      nacionalidades_id: document.getElementById("modal_garante_nacionalidades_id").value,
      direccion: document.getElementById("modal_garante_direccion").value.trim(),
      empresa: document.getElementById("modal_garante_empresa").value.trim(),
      cargo: document.getElementById("modal_garante_cargo").value.trim(),
      tiempo_laborando: document.getElementById("modal_garante_tiempo_laborando").value,
      sueldo: document.getElementById("modal_garante_sueldo").value,
      telefono_empresa: document.getElementById("modal_garante_telefono_empresa").value.trim(),
      direccion_empresa: document.getElementById("modal_garante_direccion_empresa").value.trim(),
    };

    $.ajax({
      type: "POST",
      url: "../ajax/Clientes.php",
      data: { crearGaranteRapido: 1, garante: JSON.stringify(data) },
      dataType: "json",
      success: function (response) {
        if (response.status !== "ok") {
          Swal.fire("No se pudo guardar", response.message, "error");
          return;
        }
        guarantors.push(response.garante);
        renderGuarantors();
        modalForm.reset();
        modalForm.classList.remove("was-validated");
        modalForm.querySelectorAll(".is-valid, .is-invalid").forEach((input) => input.classList.remove("is-valid", "is-invalid"));
        bootstrap.Modal.getOrCreateInstance(modal).hide();
      },
      error: function (xhr) {
        const message = xhr.responseJSON && xhr.responseJSON.message
          ? xhr.responseJSON.message
          : "Ocurrió un error al guardar el garante.";
        Swal.fire("Error", message, "error");
      },
    });
  });

  form.addEventListener("input", function (event) {
    if (event.target.matches("input, select, textarea")) {
      validateMainForm(submitAttempted);
    }
  });
  form.addEventListener("blur", function (event) {
    const element = event.target;
    if (
      element.matches("input, select, textarea") &&
      (element.required || element.value.trim() !== "")
    ) {
      validateMainForm(false);
      validateInput(element, element.required, true);
    }
  }, true);
  document.getElementById("perfilCliente").addEventListener("change", setProfile);
  document.getElementById("perfilGarante").addEventListener("change", setProfile);

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    submitAttempted = true;
    const phoneDraftValid = addPendingPhone();
    const optionalDraftsValid = addPendingOptionalRows();
    if (phoneDraftValid) renderPhones();
    if (optionalDraftsValid) {
      renderRelatives();
      renderReferences();
    }
    if (!validateMainForm(true)) {
      showFirstInvalidTab();
      Swal.fire("Formulario incompleto", "Revise las secciones marcadas en rojo y complete los datos requeridos.", "warning");
      return;
    }
    if (!phoneDraftValid) {
      bootstrap.Tab.getOrCreateInstance(document.getElementById("tab-telefonos-btn")).show();
      Swal.fire("Teléfono incompleto", "Complete o elimine el teléfono que está ingresando antes de guardar.", "warning");
      return;
    }

    const payload = {
      id_cliente: Number(document.getElementById("id_cliente").value),
      tipo_perfil: isClient() ? "cliente" : "garante",
      estado: document.getElementById("estado").value,
      tipos_documentos_id: value("tipos_documentos_id"),
      numero_documento: documentoNormalizado(
        document.getElementById("numero_documento"),
        document.getElementById("tipos_documentos_id"),
      ),
      nombres_cliente: value("nombres_cliente"),
      apellidos_clientes: value("apellidos_clientes"),
      fecha_nacimiento: value("fecha_nacimiento"),
      estado_civil: value("estado_civil"),
      nacionalidades_id: value("nacionalidades_id"),
      correo: value("correo"),
      direccion: value("direccion"),
      referencia_direccion: value("referencia_direccion"),
      limite_credito: isClient() ? value("limite_credito").replace(/,/g, "") : null,
      empresa: Object.fromEntries(fields.employment.map((id) => [id, value(id)])),
      telefonos: phones,
      familiares: isClient() ? relatives : [],
      referencias: isClient() ? references : [],
      garantes: isClient() ? guarantors.map((item) => item.id) : [],
    };
    const button = form.querySelector('button[type="submit"]');
    button.disabled = true;

    $.ajax({
      type: "POST",
      url: "../ajax/Clientes.php",
      data: { guardarExpediente: 1, expediente: JSON.stringify(payload) },
      dataType: "json",
      success: function (response) {
        if (response.status !== "ok") {
          Swal.fire("No se pudo guardar", response.message, "error");
          button.disabled = false;
          return;
        }
        Swal.fire("Guardado", response.message, "success").then(function () {
          window.location.href = "consultarCliente.php";
        });
      },
      error: function (xhr) {
        const message = xhr.responseJSON && xhr.responseJSON.message
          ? xhr.responseJSON.message
          : "Ocurrió un error al guardar el expediente.";
        Swal.fire("Error", message, "error");
        button.disabled = false;
      },
    });
  });

  if (limitInput) {
    limitInput.addEventListener("input", function () {
      const raw = limitInput.value.replace(/[^0-9.]/g, "").split(".");
      if (!raw[0]) {
        limitInput.value = "";
        return;
      }
      let integer = raw[0].replace(/^0+(?=\d)/, "");
      integer = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
      limitInput.value = raw.length > 1
        ? integer + "." + raw.slice(1).join("").slice(0, 2)
        : integer;
    });
    limitInput.addEventListener("blur", function () {
      const number = Number(limitInput.value.replace(/,/g, ""));
      if (limitInput.value && Number.isFinite(number)) {
        limitInput.value = new Intl.NumberFormat("es-DO", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(number);
      }
    });
  }

  setProfile();
  instalarFiltrosEntrada(document);
  instalarFormatoDocumento(
    document.getElementById("numero_documento"),
    document.getElementById("tipos_documentos_id"),
  );
  instalarFormatoDocumento(
    document.getElementById("modal_garante_numero_documento"),
    document.getElementById("modal_garante_tipos_documentos_id"),
  );
  loadCatalogs()
    .then(loadExisting)
    .then(function () {
      setProfile();
      validateMainForm(false);
    })
    .catch(function (error) {
      Swal.fire("Error de carga", error.message || "No se pudieron cargar los datos del expediente.", "error");
    });
});
