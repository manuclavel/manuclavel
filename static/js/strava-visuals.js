const panel = document.querySelector('#strava-visuals');
const dayMs = 86400000;
const symbols = { Run: 'r', Ride: 'c', WeightTraining: 'g', Workout: 'g', Crossfit: 'g' };
const shortDate = day => new Date(day * dayMs).toISOString().slice(5, 10);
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
        const calendarWeeks = weeks.slice(-52);
        const calendar = chart('Training calendar', 133, 'Days with recorded activities by week');
        const step = 500 / Math.max(calendarWeeks.length, 12);
        for (const [offset, label] of ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].entries()) {
            calendar.append(svgElement('text', { x: 12, y: 33 + offset * 13 }, label));
            for (const [column, week] of calendarWeeks.entries()) {
                const day = week + offset;
                if (day < first || day > last) continue;
                const marks = byDay.get(day) ?? '';
                const cell = svgElement('text', {
                    x: 43 + column * step, y: 33 + offset * 13,
                    class: 'strava-mark strava-' + (marks.length > 1 ? 'multiple' : marks || 'rest')
                }, marks.length > 1 ? '▓' : marks ? '▒' : '·');
                cell.append(svgElement('title', {}, shortDate(day) + ' · ' + marks.length + ' activities'));
                calendar.append(cell);
            }
        }
        calendar.append(svgElement('text', { x: 43, y: 15 }, shortDate(Math.max(first, calendarWeeks[0]))),
            svgElement('text', { x: 543, y: 15, 'text-anchor': 'end' }, shortDate(last)));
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
