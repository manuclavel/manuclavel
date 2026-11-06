for (const totals of document.querySelectorAll('.strava-totals')) {
    const tables = new Map([...totals.querySelectorAll('[data-period]')].map(table => [
        table.dataset.period, [...table.querySelectorAll('td')].map(cell => {
            const target = cell.querySelector('a') ?? cell;
            return { cell: target, value: target.textContent.trim() };
        })
    ]));
    let previous = totals.querySelector('input:checked')?.value;
    totals.addEventListener('change', event => {
        if (event.target.name !== 'strava-period') return;
        const before = tables.get(previous);
        const after = tables.get(event.target.value);
        previous = event.target.value;
        if (!before || !after || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        for (const [index, { cell, value }] of after.entries()) {
            const oldValue = before[index].value;
            if (oldValue === value) continue;
            const oldDigits = oldValue.match(/\d/g) ?? [];
            const digitCount = (value.match(/\d/g) ?? []).length;
            let digitIndex = 0;
            cell.replaceChildren(...[...value].map(character => {
                if (!/\d/.test(character)) return character;
                const previousDigit = oldDigits[oldDigits.length - digitCount + digitIndex];
                const delay = digitIndex++ * 35;
                if (previousDigit === character) return character;
                const reel = document.createElement('span');
                reel.className = 'strava-digit-reel';
                const incoming = document.createElement('span');
                incoming.textContent = character;
                const outgoing = document.createElement('span');
                outgoing.textContent = previousDigit ?? ' ';
                outgoing.setAttribute('aria-hidden', 'true');
                reel.append(incoming, outgoing);
                const options = { duration: 320, delay, easing: 'ease-out', fill: 'both' };
                outgoing.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }], options);
                incoming.animate([{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], options)
                    .addEventListener('finish', () => reel.replaceWith(character), { once: true });
                return reel;
            }));
        }
    });
}
