/*
	Astrophotography gallery
	- Each <article class="astro-entry"> is one object; each <figure class="astro-photo"> inside it is one photo.
	- Cards with 2+ photos get the "stack" look and a photo-count badge.
	- Adds small "chips" with key specs (from the first photo) to each card.
	- Clicking a card opens a viewer: large image, a thumbnail strip to flip between that object's photos,
	  the object's caption, the photo's note, and that photo's specs (empty rows are hidden).
	- Arrow keys / buttons step through every photo in the gallery; Esc or clicking outside closes it.
	Without JavaScript, clicking a card's image just opens the full-resolution file.
*/
(function () {
	var entries = Array.prototype.slice.call(document.querySelectorAll('.astro-entry'));
	var viewer = document.querySelector('.astro-viewer');
	if (!entries.length || !viewer || typeof viewer.showModal !== 'function') return;

	var viewerImg = viewer.querySelector('.astro-viewer-image img');
	var viewerInfo = viewer.querySelector('.astro-viewer-info');
	var strip = viewer.querySelector('.astro-viewer-strip');
	var counter = viewer.querySelector('.astro-viewer-counter');

	// Spec rows to show as chips on each card (only if filled in).
	var CHIP_FIELDS = ['Total exposure', 'Lens / telescope', 'Camera'];

	function isEmpty(value) {
		value = (value || '').trim();
		return !value || value === '—' || value === '-';
	}

	function photosOf(entry) {
		return Array.prototype.slice.call(entry.querySelectorAll('.astro-photo'));
	}

	function photoData(photo) {
		var link = photo.querySelector('.astro-image');
		var img = photo.querySelector('img');
		var note = photo.querySelector('figcaption');
		return {
			full: link.getAttribute('href'),
			thumb: img.getAttribute('src'),
			alt: img.getAttribute('alt') || '',
			note: note ? note.textContent.trim() : '',
			specs: photo.querySelector('.astro-specs')
		};
	}

	function specValue(photo, label) {
		var dts = photo.querySelectorAll('.astro-specs dt');
		for (var i = 0; i < dts.length; i++) {
			if (dts[i].textContent.trim() === label) {
				var dd = dts[i].nextElementSibling;
				var value = dd ? dd.textContent.trim() : '';
				return isEmpty(value) ? '' : value;
			}
		}
		return '';
	}

	// Flat list of every photo, so arrows can walk through the whole gallery.
	var flat = [];

	entries.forEach(function (entry, entryIndex) {
		var photos = photosOf(entry);
		if (!photos.length) return;
		photos.forEach(function (_, photoIndex) {
			flat.push({ entry: entryIndex, photo: photoIndex });
		});

		// Stack look + count badge
		if (photos.length > 1) {
			entry.classList.add('is-stack');
			var badge = document.createElement('span');
			badge.className = 'astro-count';
			badge.textContent = photos.length + ' photos';
			photos[0].querySelector('.astro-image').appendChild(badge);
		}

		// Chips from the first photo's specs
		var chips = document.createElement('ul');
		chips.className = 'astro-chips';
		CHIP_FIELDS.forEach(function (label) {
			var value = specValue(photos[0], label);
			if (value) {
				var li = document.createElement('li');
				li.textContent = value;
				chips.appendChild(li);
			}
		});
		if (chips.children.length) entry.querySelector('.astro-info').appendChild(chips);

		entry.addEventListener('click', function (event) {
			event.preventDefault();
			open(entryIndex, 0);
		});
	});

	var currentEntry = 0;
	var currentPhoto = 0;
	var loadToken = 0;

	function cleanSpecs(specs) {
		var copy = specs.cloneNode(true);
		var dts = Array.prototype.slice.call(copy.querySelectorAll('dt'));
		dts.forEach(function (dt) {
			var dd = dt.nextElementSibling;
			if (dd && dd.tagName === 'DD' && isEmpty(dd.textContent)) {
				dd.remove();
				dt.remove();
			}
		});
		if (!copy.querySelector('dt')) {
			var dl = copy.querySelector('dl');
			var msg = document.createElement('p');
			msg.className = 'astro-specs-empty';
			msg.textContent = 'Details coming soon.';
			if (dl) dl.replaceWith(msg); else copy.appendChild(msg);
		}
		return copy;
	}

	function show(entryIndex, photoIndex) {
		var entry = entries[entryIndex];
		var photos = photosOf(entry);
		currentEntry = entryIndex;
		currentPhoto = photoIndex;
		var data = photoData(photos[photoIndex]);

		// Show the thumbnail right away, then swap in the full-resolution file once it has loaded.
		var token = ++loadToken;
		viewerImg.src = data.thumb;
		viewerImg.alt = data.alt;
		if (data.full !== data.thumb) {
			var hi = new Image();
			hi.onload = function () {
				if (token === loadToken) viewerImg.src = data.full;
			};
			hi.src = data.full;
		}

		// Thumbnail strip (only for objects with several photos)
		strip.innerHTML = '';
		if (photos.length > 1) {
			photos.forEach(function (photo, i) {
				var d = photoData(photo);
				var btn = document.createElement('button');
				btn.type = 'button';
				btn.setAttribute('aria-label', 'Photo ' + (i + 1) + (d.note ? ': ' + d.note : ''));
				if (i === photoIndex) btn.classList.add('is-active');
				var t = document.createElement('img');
				t.src = d.thumb;
				t.alt = '';
				btn.appendChild(t);
				btn.addEventListener('click', function () { show(entryIndex, i); });
				strip.appendChild(btn);
			});
		}

		// Caption (object) + note (this photo) + specs (this photo)
		viewerInfo.innerHTML = '';
		var caption = entry.querySelector('.astro-caption').cloneNode(true);
		if (data.note) {
			var note = document.createElement('p');
			note.className = 'astro-photo-note';
			note.textContent = data.note;
			var h2 = caption.querySelector('h2');
			if (h2) h2.after(note); else caption.prepend(note);
		}
		var full = document.createElement('a');
		full.className = 'astro-full-link';
		full.href = data.full;
		full.target = '_blank';
		full.textContent = 'Open full-resolution image ↗';
		caption.appendChild(full);
		viewerInfo.appendChild(caption);
		if (data.specs) viewerInfo.appendChild(cleanSpecs(data.specs));

		counter.textContent = photos.length > 1 ? 'Photo ' + (photoIndex + 1) + ' of ' + photos.length : '';
		counter.style.display = photos.length > 1 ? '' : 'none';
		viewer.scrollTop = 0;
	}

	function step(delta) {
		var pos = 0;
		for (var i = 0; i < flat.length; i++) {
			if (flat[i].entry === currentEntry && flat[i].photo === currentPhoto) { pos = i; break; }
		}
		var next = flat[(pos + delta + flat.length) % flat.length];
		show(next.entry, next.photo);
	}

	function open(entryIndex, photoIndex) {
		show(entryIndex, photoIndex);
		if (!viewer.open) {
			viewer.showModal();
			document.body.classList.add('astro-viewer-open');
		}
	}

	function close() {
		viewer.close();
	}

	viewer.addEventListener('close', function () {
		document.body.classList.remove('astro-viewer-open');
		var link = entries[currentEntry].querySelector('.astro-image');
		if (link) link.focus({ preventScroll: true });
	});

	viewer.querySelector('.astro-viewer-close').addEventListener('click', close);
	viewer.querySelector('.astro-viewer-prev').addEventListener('click', function () { step(-1); });
	viewer.querySelector('.astro-viewer-next').addEventListener('click', function () { step(1); });

	// Click on the dark backdrop (outside the dialog box) closes it
	viewer.addEventListener('click', function (event) {
		if (event.target !== viewer) return;
		var r = viewer.getBoundingClientRect();
		var inside = event.clientX >= r.left && event.clientX <= r.right &&
			event.clientY >= r.top && event.clientY <= r.bottom;
		if (!inside) close();
	});

	document.addEventListener('keydown', function (event) {
		if (!viewer.open) return;
		if (event.key === 'ArrowLeft') step(-1);
		else if (event.key === 'ArrowRight') step(1);
	});
})();
