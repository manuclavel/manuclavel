const panel = document.querySelector('#strava-visuals');
const dayMs = 86400000;
const symbols = { Run: 'r', Ride: 'c', WeightTraining: 'g', Workout: 'g', Crossfit: 'g' };
const monthName = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
});

const dayNumber = date => Math.floor(Date.parse(date) / dayMs);

function svgElement(name, attributes, text) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
}

function chart(title, height, description) {
    const figure = document.createElement('figure');
    figure.className = 'listening-history';
    const caption = document.createElement('figcaption');
    caption.textContent = title;
    const svg = svgElement('svg', {
        class: 'strava-plot', viewBox: '0 0 560 ' + height,
        role: 'img', 'aria-label': description
    });
    figure.append(caption, svg);
    panel.append(figure);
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
        for (const [id, lines] of [
            ['strava-diagonal', 'M-1 1L1 -1 M0 4L4 0 M3 5L5 3'],
            ['strava-crosshatch', 'M-1 1L1 -1 M0 4L4 0 M3 5L5 3 M-1 3L1 5 M0 0L4 4 M3 -1L5 1']
        ]) {
            const pattern = svgElement('pattern', { id, width: 4, height: 4, patternUnits: 'userSpaceOnUse' });
            pattern.append(svgElement('path', { d: lines, stroke: 'currentColor', 'stroke-opacity': 0.45,
                'stroke-width': 0.65 }));
            patterns.append(pattern);
        }
        calendar.append(patterns);
        const axisX = 54;
        const columnX = offset => 84 + offset * 73;
        calendar.append(svgElement('line', { x1: axisX, y1: 24, x2: axisX, y2: axisY,
            stroke: 'currentColor', 'stroke-opacity': 0.35 }));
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
                'text-anchor': 'end' }, label));
        }
        for (const [row, week] of calendarWeeks.entries()) {
            const y = 38 + row * 17;
            calendar.append(svgElement('line', { x1: axisX - 6, y1: y - 4, x2: axisX, y2: y - 4,
                stroke: 'currentColor', 'stroke-opacity': 0.35 }));
            for (const offset of weekdays.keys()) {
                const day = week + offset;
                if (day < first || day > last) continue;
                const marks = byDay.get(day) ?? '';
                const x = columnX(offset);
                const cell = svgElement('g', {});
                if (marks) {
                    const bounds = { x: x - 12, y: y - 11, width: 24, height: 14 };
                    const multiple = marks.length > 1;
                    cell.append(
                        svgElement('rect', { ...bounds, 'fill-opacity': 0.4,
                            class: 'strava-mark strava-' + (multiple ? 'multiple' : marks) }),
                        svgElement('rect', { ...bounds,
                            fill: multiple ? 'url(#strava-crosshatch)' : 'url(#strava-diagonal)' })
                    );
                } else {
                    cell.append(svgElement('text', { x, y, 'text-anchor': 'middle',
                        class: 'strava-mark strava-rest' }, '·'));
                }
                cell.append(svgElement('title', {}, fullDate.format(day * dayMs) + ' · ' +
                    marks.length + (marks.length === 1 ? ' activity' : ' activities')));
                calendar.append(cell);
            }
        }
        calendar.append(svgElement('line', { x1: axisX, y1: axisY, x2: 552, y2: axisY,
            stroke: 'currentColor', 'stroke-opacity': 0.18 }));
        for (const [offset, label] of weekdays.entries()) {
            calendar.append(svgElement('text', { x: columnX(offset), y: axisY + 17, 'text-anchor': 'middle' }, label));
        }
        const legend = document.createElement('p');
        legend.className = 'strava-legend';
        for (const [mark, label] of Object.entries({r:'Run', c:'Ride', g:'Gym', o:'Other', multiple:'Multiple'})) {
            const item = document.createElement('span');
            item.className = 'strava-' + mark;
            item.textContent = label;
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
