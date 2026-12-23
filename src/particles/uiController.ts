// The settings panel: a gear icon that opens sliders, color pickers and
// toggles for every setting, plus reset/share and the shape tools. Styles are
// in particles.css.
import { bindSlider } from "./slider";
import type { ColorMode, SettingKey, Settings } from "./config";
import { COLOR_MODES, RANGES, SPECIES_DRAG } from "./config";
import type { ParticleSystem } from "./particleSystem";
import { mountOnBody } from "./dom";
import { settingsLook, warm } from "./look";
import { PresetPanel } from "./presetPanel";

// the few settings whose key names read badly; the rest use the key itself
const LABELS: Partial<Record<SettingKey, string>> = {
	AVERAGE_PARTICLE_SIZE: "particle size",
	FIREFLIES: "fireflies · 5 moving lights",
	EXPLOSION_FORCE: "touch force",
	EXPLOSION_RADIUS: "touch radius",
	SMOOTHING_FACTOR: "softening",
	ENABLE_VORTEX_FORCE: "samus touch",
	SPECIES_FORCE: "species pull",
	DYE_SPREAD: "dye spread",
};

// experimental: what each color mode does, and the settings only it uses
const MODE_NOTES: Record<ColorMode, string> = {
	off: "color is just color.",
	species: "each color pulls or pushes on every other, and not evenly: some chase, some run. needs drag, so it turns drag up while on.",
	dye: "hold to paint. particles that rub past each other trade colors, so stirring spreads it.",
};

// A labelled slider for a setting; `mode` shows it only in that color mode.
function slider(key: SettingKey, mode?: ColorMode) {
	const range = RANGES[key];
	const label = LABELS[key] ?? key.toLowerCase().replace(/_/g, " ");
	return `
		<div class="control-group range"${mode ? ` data-mode="${mode}"` : ""}>
			<div class="range-head"><label for="${key}">${label}</label><span id="${key}_VALUE" class="value-display"></span></div>
			<div class="slider-row">
				<input type="range" id="${key}" class="slider-input"
					min="${range.min}" max="${range.max}" step="${range.step}" value="${range.default}">
			</div>
		</div>
	`;
}

type SettingChange = <K extends SettingKey>(key: K, value: Settings[K]) => void;

export class UIController {
	private sliders = new Map<SettingKey, (n: number) => void>();
	private particleControls: HTMLElement | null = null;
	private settingsIcon: HTMLElement | null = null;
	readonly presets: PresetPanel;
	// species turns drag up to what it needs; leaving species puts back this
	private dragBeforeSpecies: number | null = null;

	constructor(
		private system: ParticleSystem,
		private onSettingChange: SettingChange,
		initialSettings: Settings,
	) {
		this.initControls();
		this.bindEvents();
		this.presets = new PresetPanel(system);
		this.presets.bind();
		this.updateUI(initialSettings);
	}

	initControls() {
		// Insert the controls template into the DOM
		const controlsContainer = document.getElementById('particle-controls-container');
		if (!controlsContainer) {
			const container = document.createElement("div");
			container.id = 'particle-controls-container';
			container.innerHTML = this.generateControlsTemplate();
			mountOnBody(container);
			
			// Create success message div for notifications
			const successMsg = document.createElement("div");
			successMsg.setAttribute("role", "status");
			successMsg.id = "success-message";
			successMsg.className = "success-message";
			mountOnBody(successMsg);
			
			// Create always visible settings icon
			const settingsIcon = document.createElement("button");
			settingsIcon.setAttribute("aria-label", "particle settings");
			settingsIcon.setAttribute("aria-controls", "particle-controls-container");
			settingsIcon.id = "settings-icon";
			settingsIcon.className = "settings-icon";
			settingsIcon.textContent = "⚙\uFE0E";
			mountOnBody(settingsIcon);
		}

		this.particleControls = document.querySelector<HTMLElement>(".particle-controls");
		this.particleControls?.addEventListener("keydown", (event) => {
			if (event.key === "Escape" && !event.defaultPrevented) {
				this.hideControlPanel();
				this.settingsIcon?.focus();
			}
		});
		this.settingsIcon = document.getElementById("settings-icon");

		// Start with controls hidden
		if (this.particleControls) {
			this.particleControls.style.display = "none";
		}
	}

	generateControlsTemplate() {
		return `
			<div class="particle-controls" role="region" aria-label="particle settings">
				<div class="control-header">
					<h3>particle settings</h3>
					<button id="resetDefaults">reset</button>
					<button id="configToggle" aria-label="close settings">×</button>
				</div>
				<div id="controlsContent" class="control-content">
					${this.generateControlGroups()}
					${PresetPanel.template()}
				</div>
				<div class="panel-actions">
					<button id="startTour" class="button">tour</button>
					<button id="generateShareLink" class="button">copy link</button>
				</div>
			</div>
		`;
	}

	generateControlGroups() {
		let html = '';

		// Group controls by category with updated names and added ELASTICITY
		const categories: Record<string, SettingKey[]> = {
			'particles': ['PARTICLE_COUNT', 'AVERAGE_PARTICLE_SIZE', 'ELASTICITY'],
			'lighting': ['BACKLIGHT', 'FIREFLIES'],
			'forces': ['GRAVITY', 'DRAG', 'ATTRACT', 'SMOOTHING_FACTOR', 'EXPLOSION_RADIUS', 'EXPLOSION_FORCE', 'ENABLE_VORTEX_FORCE'],
			'color': ['PARTICLE_SINGLE_COLOR', 'PARTICLE_COLOR'],
			'connections': ['INTERACTION_RADIUS', 'CONNECTION_OPACITY', 'CONNECTION_WIDTH', 'CONNECTION_COLOR']
		};

		let first = true;
		for (const [category, keys] of Object.entries(categories)) {
			const open = first;
			first = false;
			html += `
				<div class="control-section">
					<button type="button" class="section-toggle" data-section="${category}" aria-expanded="${open}">
						<span class="chevron" aria-hidden="true"></span>${category}
					</button>
					<div class="section-body${open ? ' open' : ''}" data-section-body="${category}">
			`;

			for (const key of keys) {
				const range = RANGES[key];
				if (!range) continue;
				
				const labelText = LABELS[key] ?? key.toLowerCase().replace(/_/g, ' ');
				
				if (key === 'CONNECTION_COLOR' || key === 'PARTICLE_COLOR') {
					html += `
						<div class="control-group">
							<label for="${key}">${labelText}</label>
							<div class="slider-row">
								<input type="color" id="${key}" class="color-picker" value="${range.default}">
								<span id="${key}_VALUE" class="value-display">${range.default}</span>
							</div>
						</div>
					`;
				} else if (key === 'ENABLE_VORTEX_FORCE' || key === 'PARTICLE_SINGLE_COLOR') {
					const label = key === 'PARTICLE_SINGLE_COLOR' ? 'one color' : labelText;
					const note = key === 'PARTICLE_SINGLE_COLOR' ? 'same for all' : 'hold to charge, let go';
					html += `
						<div class="control-group">
							<label for="${key}">${label}</label>
							<div class="slider-row">
								<input type="checkbox" id="${key}" ${range.default ? 'checked' : ''}>
								<span class="value-display">${note}</span>
							</div>
						</div>
					`;
				} else {
					html += slider(key);
				}
			}

			if (category === "lighting") {
				html += `
					<div class="control-group lamp-options">
						<label>color<input type="color" id="LIGHT_COLOR" class="color-picker"></label>
						<label>rainbow<input type="checkbox" id="RAINBOW"></label>
					</div>
					<div class="control-group lamp-position">
						<span>move backlight</span>
						<label>follow mouse<input type="checkbox" id="FOLLOW_MOUSE"></label>
					</div>
					<button type="button" id="lampPad" aria-label="move backlight with arrow keys"></button>
				`;
			}

			if (category === 'color') {
				html += `
					<div class="button-row" style="margin-top: 0;">
						<button id="randomizeColors" class="button">randomize colors</button>
					</div>
				`;
			}

			html += '</div></div>';
		}

		html += this.generateShapesSection() + this.generateExperimentalSection();
		return html;
	}

	generateShapesSection() {
		return `
			<div class="control-section">
				<button type="button" class="section-toggle" data-section="shapes" aria-expanded="false">
					<span class="chevron" aria-hidden="true"></span>shapes
				</button>
				<div class="section-body" data-section-body="shapes">
					<p class="section-note">solid obstacles the particles have to flow around.</p>
					<div class="button-row" style="margin-top: 0; flex-direction: column;">
						<button id="toggleShapeMode" class="button">place shapes</button>
						<button id="clearShapes" class="button">clear all shapes</button>
					</div>
				</div>
			</div>
		`;
	}

	// The color modes, and each mode's own controls (shown only in that mode).
	generateExperimentalSection() {
		return `
			<div class="control-section">
				<button type="button" class="section-toggle" data-section="experimental" aria-expanded="false">
					<span class="chevron" aria-hidden="true"></span>experimental
				</button>
				<div class="section-body" data-section-body="experimental">
					<div class="button-row mode-row" role="radiogroup" aria-label="color mode" style="margin-top: 0;">
						${COLOR_MODES.map((m) => `<button type="button" id="colorMode-${m}" class="button" role="radio" data-color-mode="${m}">${m}</button>`).join("")}
					</div>
					<p class="section-note" id="colorModeNote"></p>
					${slider("SPECIES_FORCE", "species")}
					${slider("LIGHT_ATTRACTION", "species")}
					<p class="section-note" data-mode="species">with lighting on, positive values seek light and negative values avoid it.</p>
					<div class="button-row" data-mode="species" style="margin-top: 0;">
						<button id="newSpecies" class="button">new species</button>
					</div>
					${slider("DYE_SPREAD", "dye")}
				</div>
			</div>
		`;
	}

	private updateLamp() {
		const s = this.system.settings;
		const pad = document.getElementById("lampPad")!;
		pad.style.setProperty("--x", s.LIGHT_X * 100 + "%");
		pad.style.setProperty("--y", s.LIGHT_Y * 100 + "%");
		pad.style.setProperty("--tint", s.RAINBOW ? "#fff" : s.LIGHT_COLOR);
		for (const key of ["RAINBOW", "FOLLOW_MOUSE"] as const) {
			(document.getElementById(key) as HTMLInputElement).checked = s[key];
		}
	}

	private bindLamp() {
		const pad = document.getElementById("lampPad")!;
		const place = (x: number, y: number) => {
			this.onSettingChange("FOLLOW_MOUSE", false);
			this.onSettingChange("LIGHT_X", Math.round(x * 1000) / 1000);
			this.onSettingChange("LIGHT_Y", Math.round(y * 1000) / 1000);
			if (!this.system.settings.BACKLIGHT) {
				this.onSettingChange("BACKLIGHT", 1);
				this.sliders.get("BACKLIGHT")?.(1);
			}
			this.updateLamp();
		};
		const move = (e: PointerEvent) => {
			if (!pad.hasPointerCapture(e.pointerId)) return;
			const rect = pad.getBoundingClientRect();
			place((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
		};
		pad.addEventListener("pointerdown", e => {
			if (!e.isPrimary || e.button !== 0) return;
			pad.setPointerCapture(e.pointerId);
			move(e);
		});
		pad.addEventListener("pointermove", move);
		pad.addEventListener("keydown", e => {
			const s = this.system.settings;
			const dx = Number(e.key === "ArrowRight") - Number(e.key === "ArrowLeft");
			const dy = Number(e.key === "ArrowDown") - Number(e.key === "ArrowUp");
			if (!dx && !dy) return;
			e.preventDefault();
			place(s.LIGHT_X + dx * 0.02, s.LIGHT_Y + dy * 0.02);
		});
	}

	bindEvents() {
		this.bindLamp();
		for (const input of document.querySelectorAll<HTMLInputElement>(".particle-controls .slider-input")) {
			const key = input.id as SettingKey;
			const output = document.getElementById(key + "_VALUE")!;
			this.sliders.set(key, bindSlider(input, key, output, n => this.onSettingChange(key, n)));
		}

		// Set up special controls: color pickers
		for (const colorKey of ["CONNECTION_COLOR", "PARTICLE_COLOR", "LIGHT_COLOR"] as const) {
			const colorPicker = document.getElementById(colorKey);
			if (!colorPicker) continue;
			const handleColorChange = () => {
				const value = newColorPicker.value;
				this.onSettingChange(colorKey, value);
				if (colorKey === "LIGHT_COLOR") {
					this.onSettingChange("RAINBOW", false);
					this.updateLamp();
				}

				// picking a particle color means you want one color
				const single = document.getElementById("PARTICLE_SINGLE_COLOR") as HTMLInputElement | null;
				if (colorKey === "PARTICLE_COLOR" && single && !single.checked) {
					single.checked = true;
					this.onSettingChange("PARTICLE_SINGLE_COLOR", true);
				}

				const valueDisplay = document.getElementById(`${colorKey}_VALUE`);
				if (valueDisplay) {
					valueDisplay.textContent = value;
				}
			};

			const newColorPicker = colorPicker.cloneNode(true) as HTMLInputElement;
			colorPicker.replaceWith(newColorPicker);
			
			newColorPicker.addEventListener('input', handleColorChange);
			newColorPicker.addEventListener('change', handleColorChange);
			newColorPicker.addEventListener('touchstart', (e) => {
				e.stopPropagation(); // Prevent canvas interaction while using color picker
			}, { passive: true });
		}
		
		// Checkbox controls
		for (const checkboxKey of ["ENABLE_VORTEX_FORCE", "PARTICLE_SINGLE_COLOR", "RAINBOW", "FOLLOW_MOUSE"] as const) {
			const checkbox = document.getElementById(checkboxKey);
			if (!checkbox) continue;
			const handleCheckboxChange = () => {
				this.onSettingChange(checkboxKey, newCheckbox.checked);
				if (checkboxKey === "RAINBOW") this.updateLamp();
			};

			const newCheckbox = checkbox.cloneNode(true) as HTMLInputElement;
			checkbox.replaceWith(newCheckbox);

			newCheckbox.addEventListener('change', handleCheckboxChange);
			newCheckbox.addEventListener('touchstart', (e) => {
				e.stopPropagation();
			}, { passive: true });
		}
		
		// Settings icon (always visible) for opening
		if (this.settingsIcon) {
			this.settingsIcon.addEventListener('click', () => {
				this.showControlPanel();
			});
			
			this.settingsIcon.addEventListener('touchend', (e) => {
				e.preventDefault();
				this.showControlPanel();
			}, { passive: false });
		}
		
		// Config toggle button in the panel (close button)
		const configToggle = document.getElementById("configToggle");
		
		if (configToggle && this.particleControls) {
			// Clone to remove existing listeners
			const newToggle = configToggle.cloneNode(true);
			configToggle.replaceWith(newToggle);
			
			newToggle.addEventListener('click', () => {
				this.hideControlPanel();
			});
			
			// Also add touch event
			newToggle.addEventListener('touchend', (e) => {
				e.preventDefault();
				this.hideControlPanel();
			}, { passive: false });
		}
		
		const onTap = (id: string, action: () => void) => {
			document.getElementById(id)?.addEventListener("click", action);
		};

		onTap("resetDefaults", () => {
			this.system.settingsManager.resetToDefaults();
			this.updateUI(this.system.settingsManager.getAllSettings());
			this.showSuccessMessage("settings reset to defaults");
		});

		onTap("generateShareLink", () => {
			const link = settingsLook(this.system.settingsManager.toQuery());
			warm(link);
			void this.copyToClipboard(link);
		});

		onTap("startTour", () => this.system.tour.start());

		onTap("randomizeColors", () => {
			this.system.randomizeColors();
			this.showSuccessMessage("colors randomized");
		});

		for (const mode of COLOR_MODES) onTap(`colorMode-${mode}`, () => this.setColorMode(mode));

		onTap("newSpecies", () => {
			this.system.newSpecies();
			this.showSuccessMessage("new species");
		});

		// Accordion sections — one open at a time
		for (const toggle of document.querySelectorAll<HTMLElement>('.section-toggle')) {
			toggle.addEventListener('click', () => {
				const wasOpen = toggle.getAttribute('aria-expanded') === 'true';
				for (const other of document.querySelectorAll('.section-toggle')) {
					other.setAttribute('aria-expanded', 'false');
				}
				for (const body of document.querySelectorAll('.section-body')) {
					body.classList.remove('open');
				}
				if (!wasOpen) {
					toggle.setAttribute('aria-expanded', 'true');
					document
						.querySelector(`[data-section-body="${toggle.dataset.section}"]`)
						?.classList.add('open');
					const content = toggle.closest<HTMLElement>(".control-content");
					if (content) content.scrollTop += toggle.getBoundingClientRect().top - content.getBoundingClientRect().top;
				}
			});
		}

		// Shape mode
		const shapeModeButton = document.getElementById("toggleShapeMode");
		if (shapeModeButton) {
			shapeModeButton.addEventListener('click', () => {
				const editor = this.system.shapeEditor;
				editor.toggle();
				this.setShapeModeActive(editor.active);
				// Get the panel out of the way so the whole canvas is placeable.
				if (editor.active) this.hideControlPanel();
			});
		}

		const clearShapesButton = document.getElementById("clearShapes");
		if (clearShapesButton) {
			clearShapesButton.addEventListener('click', () => {
				const system = this.system;
				system.shapeField.clear();
				system.settingsManager.updateSetting("SHAPES", "");
				this.showSuccessMessage("shapes cleared");
			});
		}

		// Close when clicking outside
		document.addEventListener('click', (e) => {
			if (this.particleControls && this.particleControls.style.display !== "none") {
				// Check if click is outside the controls and not on the settings icon
				if (!this.particleControls.contains(e.target as Node) && e.target !== this.settingsIcon) {
					this.hideControlPanel();
				}
			}
		});
		
		// Also handle touch outside
		document.addEventListener('touchend', (e) => {
			if (this.particleControls && this.particleControls.style.display !== "none") {
				// Check if touch is outside the controls and not on the settings icon
				if (!this.particleControls.contains(e.target as Node) && e.target !== this.settingsIcon) {
					this.hideControlPanel();
				}
			}
		}, { passive: true });
	}
	
	// Species turns drag up to what it needs, and leaving species puts it
	// back, unless the drag was changed in between.
	setColorMode(mode: ColorMode) {
		const manager = this.system.settingsManager;
		const before = manager.getAllSettings();
		if (before.COLOR_MODE === mode) return;
		if (mode === "species" && before.DRAG < SPECIES_DRAG) {
			this.dragBeforeSpecies = before.DRAG;
			this.onSettingChange("DRAG", SPECIES_DRAG);
		} else if (before.COLOR_MODE === "species" && this.dragBeforeSpecies !== null) {
			if (before.DRAG === SPECIES_DRAG) this.onSettingChange("DRAG", this.dragBeforeSpecies);
			this.dragBeforeSpecies = null;
		}
		this.onSettingChange("COLOR_MODE", mode);
		this.updateUI(manager.getAllSettings());
		document.querySelector(`[data-section-body="experimental"]`)?.scrollIntoView({block:"nearest"});
	}

	setShapeModeActive(active: boolean) {
		const button = document.getElementById("toggleShapeMode");
		if (!button) return;
		button.classList.toggle("armed", active);
		button.textContent = active ? "placing…" : "place shapes";
	}

	showControlPanel() {
		if (this.particleControls) {
			this.particleControls.style.display = "block";
			if (this.settingsIcon) {
				this.settingsIcon.style.display = "none";
				this.settingsIcon.setAttribute("aria-expanded", "true");
			}
		}
	}
	
	hideControlPanel() {
		if (this.particleControls) {
			this.particleControls.style.display = "none";
			if (this.settingsIcon) {
				this.settingsIcon.style.display = "flex";
				this.settingsIcon.setAttribute("aria-expanded", "false");
			}
		}
	}

	updateUI(settings: Settings) {
		this.updateLamp();
		const mode = settings.COLOR_MODE;
		for (const button of document.querySelectorAll<HTMLElement>("[data-color-mode]")) {
			const on = button.dataset.colorMode === mode;
			button.classList.toggle("armed", on);
			button.setAttribute("aria-checked", String(on));
		}
		for (const el of document.querySelectorAll<HTMLElement>(".particle-controls [data-mode]")) {
			el.hidden = el.dataset.mode !== mode;
		}
		const note = document.getElementById("colorModeNote");
		if (note) note.textContent = MODE_NOTES[mode];

		// Update all sliders and displays
		for (const key of Object.keys(settings) as SettingKey[]) {
			const value = settings[key];
			const control = document.getElementById(key) as HTMLInputElement | null;
			const valueDisplay = document.getElementById(`${key}_VALUE`);

			if (!control) continue;
			const slider = this.sliders.get(key);
			if (slider && typeof value === "number") {
				slider(value);
				continue;
			}

			// Update control value
			if (control.type === "checkbox") {
				control.checked = !!value;
			} else {
				control.value = String(value);
			}

			// Update display value
			if (valueDisplay) {
				if (control.type === "checkbox") {
					valueDisplay.textContent = value ? 'on' : 'off';
				} else if (typeof value === "number") {
					valueDisplay.textContent = Number.parseFloat(value.toFixed(3)).toString();
				} else {
					valueDisplay.textContent = String(value);
				}
			}
		}
	}

	async copyToClipboard(text: string) {
		try {
			await navigator.clipboard.writeText(text);
			this.showSuccessMessage("link copied");
		} catch {
			window.prompt("copy this link", text);
		}
	}

	showSuccessMessage(message: string) {
		const messageElement = document.getElementById("success-message");
		if (!messageElement) return;
		
		messageElement.textContent = message;
		messageElement.classList.add("show");
		
		// Hide after 2 seconds
		setTimeout(() => {
			messageElement.classList.remove("show");
		}, 2000);
	}
}
