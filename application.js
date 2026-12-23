'use strict';

(() => {
  const dialog = document.querySelector('#application');
  const form = dialog.querySelector('form');
  const get = selector => form.querySelector(selector);
  const fields = form.elements;
  const steps = [...form.querySelectorAll('.step')];
  const title = get('#step-title');
  const change = get('#change-plan');
  const next = get('.advance');
  const back = get('.prev-step');
  const alert = get('#form-alert');
  const opener = document.querySelector('#start-intake');
  const plans = [...document.querySelectorAll('.prices [data-plan]')];
  if (location.origin !== form.dataset.origin || !form.dataset.endpoint) {
    form.dataset.endpoint = '';
    get('#preview-note').hidden = false;
  }
  let step = 0;
  let busy = false;
  let complete = false;

  function setPlan() {
    const plan = fields.plan.value;
    for (const label of form.querySelectorAll('[data-for]')) {
      label.hidden = !label.dataset.for.split(' ').includes(plan);
      label.querySelector('select,textarea').disabled = label.hidden;
    }
    const selected = get('.plan-picker :checked');
    if (selected) {
      const row = selected.closest('label');
      const name = row.querySelector('span').firstChild.textContent;
      const price = row.querySelector('b').textContent.replaceAll(' ', '\u00a0');
      const term = row.querySelector('small').textContent.toLowerCase();
      change.querySelector('span').textContent = name + ' · ' + term + ' ·\u00a0' + price;
    }
    const offer = plans.find(el => el.dataset.plan === plan) || plans[0];
    const art = offer.closest('article').querySelector('img');
    if (get('.floating-art').getAttribute('src') !== art.getAttribute('src')) {
      get('.floating-art').setAttribute('src',art.getAttribute('src'));
    }
  }

  setPlan();

  function clearError() {
    alert.textContent = '';
    if (alert.nextElementSibling !== get('.form-actions')) get('.form-actions').before(alert);
    for (const field of form.querySelectorAll('[aria-invalid]')) {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
  }

  function syncChoices(group) {
    const count = group.querySelectorAll('input:checked').length;
    group.querySelector('output').value = 'Выбрано ' + count;
    const extra = group.querySelector('.extra');
    extra.hidden = !group.querySelector('[value="other"]').checked;
    extra.querySelector('input').disabled = extra.hidden;
  }

  function showStep(index) {
    step = index;
    clearError();
    setPlan();
    steps.forEach((s,i) => {s.hidden = i !== index;});
    const choices = steps[index].querySelector('.choices');
    if (choices) syncChoices(choices);
    change.hidden = index === 0;
    back.hidden = index === 0;
    get('.receipt').hidden = true;
    get('.form-actions').hidden = false;
    title.textContent = steps[index].dataset.title;
    next.textContent = index === steps.length-1 ? 'Отправить анкету' : 'Далее';
    get('#step-index').textContent = 'Шаг ' + (index+1) + ' из ' + steps.length;
    form.style.setProperty('--part', (index+1)/steps.length);
    get('.sheet').scrollTop = 0;
    if (dialog.open) title.focus({preventScroll:true});
  }

  function open(plan) {
    if (busy) { dialog.showModal(); return; }
    if (complete) {
      form.reset();
      complete = false;
    }
    if (plan) fields.plan.value = plan;
    showStep(plan ? 1 : 0);
    dialog.showModal();
    title.focus({preventScroll:true});
  }
  for (const button of plans) {
    button.append(opener.querySelector('svg').cloneNode(true));
    button.addEventListener('click', () => open(button.dataset.plan));
  }
  opener.addEventListener('click', () => open());
  for (const close of form.querySelectorAll('.dismiss')) close.onclick = () => dialog.close();
  change.onclick = () => showStep(0);
  back.onclick = () => showStep(step-1);
  form.addEventListener('input', clearError);
  form.addEventListener('change', ({target}) => {
    if (target.name === 'plan') setPlan();
    const choices = target.closest('.choices');
    if (!choices || target.type !== 'checkbox') return;
    syncChoices(choices);
    if (target.value === 'other' && target.checked) choices.querySelector('.extra input').focus();
  });

  function invalid(field, message) {
    const group = field.closest('.identity') || (['checkbox','radio'].includes(field.type) && field.closest('fieldset'));
    (group || field.closest('label')).before(alert);
    alert.textContent = message;
    field.setAttribute('aria-invalid','true');
    field.setAttribute('aria-describedby','form-alert');
    field.focus();
    alert.scrollIntoView({block:'nearest'});
    return false;
  }

  const handle = /^@?[a-zA-Z][a-zA-Z0-9_]{3,30}[a-zA-Z0-9]$/;
  const phone = /^\+?\d{7,15}$/;
  function validate() {
    const current = steps[step];
    const inputs = current.querySelectorAll('input:enabled, select:enabled, textarea:enabled');
    for (const field of inputs) {
      const value = field.value.trim();
      if (field.type === 'checkbox' && field.name !== 'consent') {
        if (!current.querySelector('input[name="'+field.name+'"]:checked')) {
          return invalid(field, 'Выберите хотя бы один вариант ответа.');
        }
      } else if (field.name === 'age' && (!field.validity.valid || !/^\d{2,3}$/.test(value))) {
        return invalid(field,'Укажите возраст в полных годах. Программа доступна с 18 лет.');
      } else if (field.name === 'name' && !/\p{L}/u.test(value)) {
        return invalid(field,'Укажите ваше имя.');
      } else if (field.name === 'contact' && !handle.test(value) && !phone.test(value.replace(/[\s().-]/g,''))) {
        return invalid(field,'Укажите ник Telegram, например @username, или телефон с кодом страны.');
      } else if (field.name === 'consent' && !field.checked) {
        return invalid(field,'Подтвердите согласие на передачу анкеты Ульяне.');
      } else if (!field.validity.valid || (field.required && !value)) {
        return invalid(field,field.type === 'radio' ? 'Выберите формат работы.' :
          field.tagName === 'SELECT' ? 'Выберите ответ из списка.' : 'Заполните это поле.');
      }
    }
    return true;
  }

  function answers() {
    const data = new FormData(form);
    const body = Object.fromEntries([...data].map(([key,v]) => [key, v.trim()]));
    body.goals = data.getAll('goals');
    body.obstacles = data.getAll('obstacles');
    body.age = Number(body.age);
    if (data.get('consent') === 'team') body.teamConsent = true;
    body.consent = data.has('consent');
    return body;
  }
  function finish() {
    complete = true;
    fields.contact.value = '';
    steps[step].hidden = true;
    change.hidden = true;
    get('.form-actions').hidden = true;
    get('.receipt').hidden = false;
    get('#step-index').textContent = 'Анкета доставлена';
    title.textContent = 'Анкета отправлена';
    get('.sheet').scrollTop = 0;
    if (dialog.open) title.focus({preventScroll:true});
    form.reset();
  }

  form.addEventListener('submit',async event => {
    event.preventDefault();
    if (busy || complete) return;
    clearError();
    if (!validate()) return;
    if (step < steps.length-1) { showStep(step+1); return; }
    const url = form.dataset.endpoint;
    if (!url) {
      alert.textContent = 'Это предпросмотр. Ответы не отправлены.';
      alert.scrollIntoView({block:'nearest'});
      return;
    }
    const body = JSON.stringify(answers());
    busy = true;
    const controls = [...form.querySelectorAll('input:enabled, select:enabled, textarea:enabled, button:not(.dismiss)')];
    controls.forEach(c => {c.disabled = true;});
    next.textContent = 'Отправляю…';
    form.setAttribute('aria-busy','true');
    const controller = new AbortController();
    const timeout = setTimeout(()=>controller.abort(),14500);
    try {
      const res = await fetch(url,{method:'POST', headers:{'Content-Type':'application/json'},
        body, credentials:'omit', referrerPolicy:'no-referrer', redirect:'error', signal:controller.signal});
      const result = await res.json();
      if (res.ok && result.ok === true) finish();
      else if (res.status === 503) alert.textContent = 'Приём заявок временно недоступен. Ответы остались в форме. Попробуйте позже.';
      else if (res.status === 429) alert.textContent = 'Слишком много попыток. Попробуйте через минуту.';
      else if (res.status === 400) alert.textContent = 'Проверьте ответы, имя и контакт, затем попробуйте ещё раз.';
      else alert.textContent = 'Не удалось отправить анкету. Ответы остались в форме. Попробуйте позже.';
    } catch {
      alert.textContent = 'Не удалось подтвердить доставку. Проверьте соединение. Ответы остались в форме.';
    } finally {
      clearTimeout(timeout);
      busy = false;
      controls.forEach(c => {c.disabled = false;});
      next.textContent = 'Отправить анкету';
      form.removeAttribute('aria-busy');
      if (alert.textContent) alert.scrollIntoView({block:'nearest'});
    }
  });
})();
