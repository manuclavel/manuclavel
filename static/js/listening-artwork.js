for (const image of document.querySelectorAll('.listening-cards img')) {
    const showPlaceholder = () => image.remove();
    if (image.complete && !image.naturalWidth) showPlaceholder();
    else image.addEventListener('error', showPlaceholder, { once: true });
}
