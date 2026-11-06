const panel = document.querySelector('#strava-visuals');
const dayMs = 86400000;
const symbols = { Run: 'r', Ride: 'c', WeightTraining: 'g', Workout: 'g', Crossfit: 'g' };
const monthName = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
});

const dayNumber = date => Math.floor(Date.parse(date) / dayMs);

for (const totals of document.querySelectorAll('.strava-totals')) {
    const tables = new Map([...totals.querySelectorAll('[data-period]')].map(table => [
        table.dataset.period, [...table.querySelectorAll('td')].map(cell => ({
            cell, value: cell.textContent.trim()
        }))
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

function svgElement(name, attributes, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
}

function chart(title, height, description) {
    const figure = document.createElement('figure');
    figure.className = 'listening-history';
    const heading = document.createElement('h2');
    heading.textContent = title;
    const svg = svgElement('svg', {
        class: 'strava-plot', viewBox: '0 0 560 ' + height,
        role: 'img', 'aria-label': description
    });
    figure.append(svg);
    panel.append(heading, figure);
    return svg;
}

if (panel) {
    const activities = JSON.parse(panel.dataset.activities)
        .map(activity => ({ ...activity, day: dayNumber(activity.date), mark: symbols[activity.type] ?? 'o' }))
        .filter(activity => Number.isFinite(activity.day));
    if (activities.length) {
        const first = Math.min(...activities.map(activity => activity.day));
        const last = Math.max(...activities.map(activity => activity.day));
        const monday = first - (new Date(first * dayMs).getUTCDay() + 6) % 7;
        const byDay = new Map();
        for (const activity of activities) {
            byDay.set(activity.day, (byDay.get(activity.day) ?? '') + activity.mark);
        }
        const weeks = Array.from({ length: Math.floor((last - monday) / 7) + 1 }, (_, i) => monday + 7 * i);
        const calendarWeeks = weeks.slice(-8);
        const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
        const axisY = 34 + calendarWeeks.length * 17;
        const calendar = chart('Training calendar', axisY + 30,
            'Weekdays run left to right. Each row is a week. Month labels group weeks by their Monday.');
        const patterns = svgElement('defs', {});
        const fills = [
            ['r', 'Run', 'M-1 1L1 -1 M0 6L6 0 M5 7L7 5'],
            ['c', 'Ride', ''],
            ['g', 'Gym', 'M1.5 1.5h0.1 M4.5 4.5h0.1'],
            ['o', 'Other', ''],
            ['multiple', 'Multiple', 'M-1 1L1 -1 M0 6L6 0 M5 7L7 5 M-1 5L1 7 M0 0L6 6 M5 -1L7 1']
        ];
        for (const [mark, , lines] of fills) {
            const pattern = svgElement('pattern', {
                id: 'strava-fill-' + mark, width: 6, height: 6, patternUnits: 'userSpaceOnUse',
                class: 'strava-' + mark
            });
            pattern.append(
                svgElement('rect', { width: 6, height: 6, class: 'strava-mark', 'fill-opacity': lines ? 0.08 : 1 }),
                svgElement('path', { d: lines, class: 'strava-pattern-stroke',
                    'stroke-width': mark === 'g' ? 1.25 : 0.7, 'stroke-linecap': 'round', fill: 'none' })
            );
            patterns.append(pattern);
        }
        calendar.append(patterns);
        const axisX = 54;
        const columnX = offset => 84 + offset * 73;
        const axisHeight = axisY - 24;
        calendar.append(svgElement('text', {
            transform: 'translate(' + (axisX - 3) + ' 24) rotate(90)',
            textLength: axisHeight, lengthAdjust: 'spacing',
            class: 'strava-calendar-axis-label'
        }, '-'.repeat(Math.round(axisHeight / 6))));
        const monthRows = new Map();
        for (const [row, week] of calendarWeeks.entries()) {
            const date = new Date(week * dayMs);
            const key = date.toISOString().slice(0, 7);
            const group = monthRows.get(key) ?? { label: monthName.format(date), first: row };
            group.last = row;
            monthRows.set(key, group);
        }
        for (const { label, first, last } of monthRows.values()) {
            calendar.append(svgElement('text', { x: axisX - 14, y: 38 + (first + last) * 17 / 2,
                'text-anchor': 'end', class: 'strava-calendar-axis-label' }, label));
        }
        for (const [row, week] of calendarWeeks.entries()) {
            const y = 38 + row * 17;
            for (const offset of weekdays.keys()) {
                const day = week + offset;
                if (day < first || day > last) continue;
                const marks = byDay.get(day) ?? '';
                const x = columnX(offset);
                const cell = svgElement('g', {});
                if (marks) {
                    const bounds = { x: x - 12, y: y - 11, width: 24, height: 14 };
                    const mark = marks.length > 1 ? 'multiple' : marks;
                    cell.append(svgElement('rect', { ...bounds, fill: 'url(#strava-fill-' + mark + ')', class: 'strava-pattern-outline' }));
                } else {
                    cell.append(svgElement('text', { x, y, 'text-anchor': 'middle',
                        class: 'strava-mark strava-rest' }, '·'));
                }
                cell.append(svgElement('title', {}, fullDate.format(day * dayMs) + ' · ' +
                    marks.length + (marks.length === 1 ? ' activity' : ' activities')));
                calendar.append(cell);
            }
        }
        calendar.append(svgElement('text', {
            x: axisX - 3, y: axisY + 3, textLength: 498, lengthAdjust: 'spacing',
            class: 'strava-calendar-axis-label'
        }, '+' + '-'.repeat(82)));
        for (const [offset, label] of weekdays.entries()) {
            calendar.append(svgElement('text', { x: columnX(offset), y: axisY + 17,
                'text-anchor': 'middle', class: 'strava-calendar-axis-label' }, label));
        }
        const legend = document.createElement('p');
        legend.className = 'strava-legend';
        for (const [mark, label] of fills) {
            const item = document.createElement('span');
            const swatch = svgElement('svg', { viewBox: '0 0 14 10', 'aria-hidden': 'true' });
            swatch.append(svgElement('rect', { width: 14, height: 10, fill: 'url(#strava-fill-' + mark + ')', class: 'strava-pattern-outline' }));
            item.append(swatch, label);
            legend.append(item);
        }
        calendar.after(legend);

    }
}

for (const route of document.querySelectorAll('[data-route]')) {
    const encoded = route.dataset.route;
    const points = [];
    let index = 0;
    let lat = 0;
    let lon = 0;
    function delta() {
        let result = 0;
        let shift = 0;
        let byte;
        do {
            if (index >= encoded.length || shift > 30) throw new Error('Invalid polyline');
            byte = encoded.charCodeAt(index++) - 63;
            if (byte < 0 || byte > 63) throw new Error('Invalid polyline');
            result |= (byte & 31) << shift;
            shift += 5;
        } while (byte >= 32);
        return result & 1 ? ~(result >> 1) : result >> 1;
    }
    try {
        while (index < encoded.length) {
            lat += delta();
            lon += delta();
            points.push([lon, -lat]);
        }
    } catch {
        continue;
    }
    if (points.length < 2) continue;
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const width = Math.max(...xs) - minX;
    const height = Math.max(...ys) - minY;
    const scale = Math.min(66 / (width || 1), 34 / (height || 1));
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS(svg.namespaceURI, 'polyline');
    svg.setAttribute('viewBox', '0 0 72 40');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Route outline');
    path.setAttribute('points', points.map(([x, y]) =>
        [(x - minX) * scale + (72 - width * scale) / 2,
            (y - minY) * scale + (40 - height * scale) / 2].join(',')).join(' '));
    svg.append(path);
    route.append(svg);
}
