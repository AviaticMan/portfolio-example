const gallery = document.getElementById("gallery");
const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightboxImg");
const closeButton = document.getElementById("close");
const bannerImages = [...document.querySelectorAll(".hero-image")];
const banners = [
    { full: "/assets/banner.jpg", color: "#010702" },
    { full: "/assets/banner2.jpg", color: "#0b0000" },
    { full: "/assets/banner3.jpg", color: "#000014" }
];
const LAST_BANNER_KEY = "portfolio-last-banner";
const LAST_GALLERY_FIRST_KEY = "portfolio-last-gallery-first";
const BANNER_INTERVAL = 25000;

let photos = [];
let cards = [];
let currentBanner = null;
let visibleBanner = 0;
let bannerChangeId = 0;

function closeLightbox() {
    lightbox.style.display = "none";
    lightboxImg.src = "";
    lightboxImg.alt = "Expanded photograph";
}

function shuffle(items) {
    for (let index = items.length - 1; index > 0; index--) {
        const randomIndex = Math.floor(Math.random() * (index + 1));
        [items[index], items[randomIndex]] = [items[randomIndex], items[index]];
    }
    return items;
}

function readStorage(key) {
    try {
        return localStorage.getItem(key);
    } catch {
        return null;
    }
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch {
        // Randomization still works if browser storage is disabled.
    }
}

function thumbnailUrl(fullUrl) {
    return fullUrl.replace(/\/([^/]+)$/, "/x$1");
}

function loadImage(src) {
    return new Promise((resolve, reject) => {
        const image = new Image();
        let settled = false;
        const finish = error => {
            if (settled) return;
            settled = true;
            image.onload = null;
            image.onerror = null;
            if (error) reject(error);
            else resolve(image);
        };

        image.onload = async () => {
            try {
                if (image.decode) await image.decode();
            } catch {
                // Continue if decode() is unsupported or rejects after load.
            }
            finish();
        };
        image.onerror = () => finish(new Error(`Unable to load ${src}`));
        image.src = src;

        if (image.complete) {
            if (image.naturalWidth > 0) finish();
            else finish(new Error(`Unable to load ${src}`));
        }
    });
}

function applyBannerTheme(banner) {
    document.body.style.setProperty("--page-accent", banner.color);
}

async function displayBanner(banner, layer, changeId, initial = false) {
    const image = bannerImages[layer];
    let loadedImage;

    try {
        try {
            loadedImage = await loadImage(thumbnailUrl(banner.full));
        } catch {
            loadedImage = await loadImage(banner.full);
        }
    } catch (error) {
        console.error(`Unable to load banner ${banner.full}:`, error);
        return false;
    }

    if (changeId !== bannerChangeId) return false;

    image.src = loadedImage.src;

    const reveal = () => {
        if (changeId !== bannerChangeId) return;

        image.classList.add("is-visible");
        if (!initial) {
            bannerImages[1 - layer].classList.remove("is-visible");
        }

        currentBanner = banner;
        visibleBanner = layer;
        // Update the registered color variable in the same frame as the image crossfade.
        applyBannerTheme(banner);
        writeStorage(LAST_BANNER_KEY, banner.full);
    };

    if (initial) {
        reveal();
    } else {
        requestAnimationFrame(() => requestAnimationFrame(reveal));
    }

    // Replace the small image with the full-quality version after it has loaded/decoded.
    loadImage(banner.full).then(fullImage => {
        if (changeId !== bannerChangeId || currentBanner !== banner || visibleBanner !== layer) return;
        image.src = fullImage.src;
    }).catch(error => {
        console.warn(`Keeping the banner thumbnail for ${banner.full}:`, error);
    });

    return true;
}

async function startBannerRotation() {
    if (bannerImages.length < 2) return;

    const previousBanner = readStorage(LAST_BANNER_KEY);
    const initialOptions = banners.filter(banner => banner.full !== previousBanner);
    const initialBanner = initialOptions[Math.floor(Math.random() * initialOptions.length)];

    bannerImages.forEach(image => {
        image.classList.remove("is-visible");
        image.removeAttribute("src");
    });

    const initialId = ++bannerChangeId;
    const shown = await displayBanner(initialBanner, 0, initialId, true);
    if (!shown) return;

    window.setInterval(async () => {
        const options = banners.filter(banner => banner !== currentBanner);
        const nextBanner = options[Math.floor(Math.random() * options.length)];
        const nextLayer = 1 - visibleBanner;
        const changeId = ++bannerChangeId;
        await displayBanner(nextBanner, nextLayer, changeId);
    }, BANNER_INTERVAL);
}

function randomizePhotos(items) {
    const previousFirst = readStorage(LAST_GALLERY_FIRST_KEY);
    shuffle(items);

    if (items.length > 1 && items[0].src === previousFirst) {
        const swapIndex = 1 + Math.floor(Math.random() * (items.length - 1));
        [items[0], items[swapIndex]] = [items[swapIndex], items[0]];
    }

    if (items.length) writeStorage(LAST_GALLERY_FIRST_KEY, items[0].src);
    return items;
}

async function load() {
    const response = await fetch("/api/gallery", { cache: "no-store" });
    if (!response.ok) throw new Error(`Gallery request failed: ${response.status}`);

    photos = randomizePhotos(await response.json());
    buildGallery();
    render("all");
}

function buildGallery() {
    const fragment = document.createDocumentFragment();

    cards = photos.map(photo => {
        const card = document.createElement("div");
        card.className = "card";
        card.dataset.category = photo.category;
        card.dataset.fullSrc = photo.src;

        const image = document.createElement("img");
        image.src = photo.previewSrc || photo.src;
        image.alt = `${photo.category} photograph`;
        image.loading = "lazy";
        image.decoding = "async";
        image.dataset.fullSrc = photo.src;
        card.appendChild(image);

        card.onclick = () => {
            lightbox.style.display = "flex";
            lightboxImg.src = photo.src;
            lightboxImg.alt = `${photo.category} photograph`;
        };

        fragment.appendChild(card);
        return card;
    });

    gallery.replaceChildren(fragment);
}

function render(category) {
    cards.forEach(card => {
        card.hidden = category !== "all" && card.dataset.category !== category;
    });
}

document.querySelectorAll(".filter").forEach(button => {
    button.onclick = () => {
        document.querySelectorAll(".filter")
            .forEach(item => item.classList.remove("active"));
        button.classList.add("active");
        render(button.dataset.category);
    };
});

closeButton.addEventListener("click", event => {
    event.stopPropagation();
    closeLightbox();
});

lightbox.addEventListener("click", event => {
    if (event.target === lightbox) closeLightbox();
});

window.addEventListener("keydown", event => {
    if (event.key === "Escape" && lightbox.style.display === "flex") {
        closeLightbox();
    }
});

startBannerRotation();
load().catch(error => console.error("Unable to load gallery:", error));
