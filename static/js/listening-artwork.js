let artworkLookup = Promise.resolve();

function findOnlineArtwork(artist, track) {
    const lookup = artworkLookup.then(async () => {
        const quote = value => '"' + value.replace(/[\\"]/g, '\\$&') + '"';
        const query = 'recording:' + quote(track) + ' AND artist:' + quote(artist);
        const params = new URLSearchParams({ query, fmt: 'json', limit: '10' });
        const response = await fetch('https://musicbrainz.org/ws/2/recording?' + params);
        if (!response.ok) return [];

        const { recordings = [] } = await response.json();
        const normalize = value => value.normalize('NFC').trim().toLowerCase();
        const releases = recordings
            .filter(recording => {
                const credit = recording['artist-credit'] ?? [];
                const name = credit.map(part => part.name + (part.joinphrase ?? '')).join('');
                return normalize(recording.title) === normalize(track) &&
                    normalize(name) === normalize(artist);
            })
            .flatMap(recording => recording.releases ?? [])
            .filter(release => release.status === 'Official');
        return [...new Set(releases.map(release => release.id))].slice(0, 3);
    });
    artworkLookup = lookup.catch(() => {}).then(() => new Promise(resolve => setTimeout(resolve, 1100)));
    return lookup;
}

for (const link of document.querySelectorAll('[data-artwork-track]')) {
    const image = link.querySelector('img');
    const { artworkArtist, artworkTrack, artworkFallback } = link.dataset;
    const showImage = (url, onError) => {
        const cover = document.createElement('img');
        cover.alt = '';
        cover.addEventListener('error', () => {
            cover.remove();
            onError();
        }, { once: true });
        cover.src = url;
        link.append(cover);
    };
    const tryOnline = async () => {
        if (!artworkArtist) return;
        try {
            const releases = await findOnlineArtwork(artworkArtist, artworkTrack);
            const tryRelease = index => {
                if (index < releases.length) {
                    showImage('https://coverartarchive.org/release/' + releases[index] + '/front-250',
                        () => tryRelease(index + 1));
                }
            };
            tryRelease(0);
        } catch {
            // The card already has a placeholder when artwork is unavailable.
        }
    };
    const recover = () => {
        image?.remove();
        if (artworkFallback) showImage(artworkFallback, tryOnline);
        else tryOnline();
    };
    if (!image || (image.complete && !image.naturalWidth)) recover();
    else image.addEventListener('error', recover, { once: true });
}
