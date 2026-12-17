#!/usr/bin/env python3
"""Phase 2: Build the 180-task stratified procedural Three.js scene bank.

Generates:
  - data/tasks_train.jsonl  (135 tasks: 3 domains x 23 + 3 domains x 22)
  - data/tasks_val.jsonl    (15 tasks:  3 domains x 2  + 3 domains x 3)
  - data/tasks_test.jsonl   (30 tasks:  strictly 5 per domain, ZERO topic overlap)

Every task conforms to the stratified JSONL task schema and passes
programmatic uniqueness, schema completeness, and zero-leakage assertions.
"""

from __future__ import annotations

import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = PROJECT_ROOT / "data"

DOMAINS = [
    "architecture",
    "indoor_diorama",
    "machines",
    "nature",
    "scifi_space",
    "interactive_toys",
]

# Split allocation per domain: 3 domains (23, 2, 5) + 3 domains (22, 3, 5) = (135, 15, 30)
SPLIT_QUOTAS: dict[str, tuple[int, int, int]] = {
    "architecture": (23, 2, 5),
    "indoor_diorama": (23, 2, 5),
    "machines": (23, 2, 5),
    "nature": (22, 3, 5),
    "scifi_space": (22, 3, 5),
    "interactive_toys": (22, 3, 5),
}


def _spec(
    theme_slug: str,
    title: str,
    setting: str,
    required_elements: list[str],
    spatial_constraints: list[str],
    lighting_mood: str,
    required_controls: list[str],
) -> dict[str, Any]:
    """Assemble a rich, cohesive natural-language brief from structured fields."""
    elems_str = "; ".join(required_elements)
    spatial_str = " ".join(
        f"({i + 1}) {c.rstrip('.')}." for i, c in enumerate(spatial_constraints)
    )
    controls_str = "; ".join(required_controls)
    brief = (
        f"Build an interactive procedural Three.js 3D scene of '{title}': {setting.rstrip('.')}. "
        f"Required architectural/structural elements: {elems_str}. "
        f"Spatial contact, grounding, and alignment rules: {spatial_str} "
        f"Lighting and atmosphere: {lighting_mood.rstrip('.')}. "
        f"Interactive UI controls (each callback must visibly update the scene immediately): {controls_str}."
    )
    return {
        "theme_slug": theme_slug,
        "title": title,
        "brief": brief,
        "required_elements": required_elements,
        "required_controls": required_controls,
        "spatial_constraints": spatial_constraints,
    }


# ===========================================================================
# DOMAIN 1: ARCHITECTURE (23 train, 2 val, 5 test = 30)
# ===========================================================================
ARCHITECTURE_SPECS: list[dict[str, Any]] = [
    # --- Train (23) ---
    _spec(
        "cliffside_lighthouse",
        "Cliffside Coastal Lighthouse",
        "A red-and-white banded masonry lighthouse rising from a stepped basalt headland beside a small stone keeper cottage and ocean water plane",
        [
            "tapered banded cylindrical lighthouse tower with recessed doorway",
            "cantilevered iron gallery deck with perimeter stanchion railing",
            "glazed cylindrical lantern room housing a glowing Fresnel beacon cone",
            "gabled stone keeper cottage seated beside the tower on the cliff terrace",
        ],
        [
            "Coastal rock plinth sits flush at y=0 above the surrounding water plane without sinking below y=-0.3",
            "Lighthouse tower base and keeper cottage foundation rest directly on the upper cliff terrace with zero vertical gap and zero overlap between tower and cottage",
            "Gallery deck, lantern glass drum, and conical cupola cap align concentrically on the tower vertical axis",
        ],
        "Cool slate-blue coastal twilight with a warm directional dusk rim light and a sweeping golden Fresnel spotlight cone casting dramatic shadows",
        [
            "ui.addSlider('Beacon Angle', 0, 360, 35, 5, fn) rotating the Fresnel emitter and volumetric light cone immediately",
            "ui.addToggle('Storm Night Mode', false, fn) darkening sky/fog and boosting lantern emissive intensity",
        ],
    ),
    _spec(
        "octagonal_garden_pavilion",
        "Octagonal Garden Pavilion",
        "A classical East-Asian style octagonal timber pavilion on a two-step stone podium surrounded by gravel garden paths",
        [
            "two-step octagonal carved stone foundation plinth with front stair steps",
            "eight vermilion perimeter columns connected by decorative tie beams and lattice railings",
            "two-tier upturned octagonal tiled roof with corner ridges and gilded lotus finial",
            "central stone pedestal tea table flanked by four curved drum stools",
        ],
        [
            "Octagonal stone plinth rests flat on y=0 with all eight columns centered symmetrically at equal radius atop the upper plinth surface",
            "Lower and upper eaves stack cleanly atop the column capitals with a recessed clerestory drum and zero floating roof segments",
            "Tea table and four stools sit centered inside the pavilion floor with clear walking space from the columns",
        ],
        "Warm late-afternoon golden sunlight casting crisp slanted column shadows across the courtyard floor and warm under-eave bounce light",
        [
            "ui.addSlider('Sun Azimuth', 0, 360, 120, 5, fn) shifting directional sun angle and shadow length across the pavilion",
            "ui.addToggle('Lanterns On', true, fn) illuminating warm hanging paper lanterns beneath the lower eaves",
        ],
    ),
    _spec(
        "stone_arch_footbridge",
        "Stone Arch Footbridge",
        "A curved masonry arch footbridge spanning a tranquil canal between two dressed-stone embankment walls",
        [
            "curved ashlar masonry arch ring with contrasting keystone and spandrel walls",
            "twin cobbled embankment quay decks flanking a shallow reflective canal bed",
            "stepped stone bridge deck with twin low parapet walls",
            "four bronze post lanterns mounted symmetrically on the four corner parapet piers",
        ],
        [
            "Left and right embankment walls sit solidly on y=0 with the water surface slightly recessed inside the channel",
            "Bridge arch springings anchor directly into both inner quay walls with zero gap and no wall-parapet clipping",
            "All four corner lantern posts stand flush atop the parapet end piers in exact bilateral X/Z symmetry",
        ],
        "Crisp European morning mist with pale azure sky, soft directional sun glinting on the canal, and optional warm amber post lamps",
        [
            "ui.addToggle('Evening Lamps', false, fn) switching from morning daylight to blue-hour dusk with glowing bronze post lanterns",
            "ui.addSlider('Water Level', -0.15, 0.25, 0.0, 0.02, fn) raising or lowering the canal water plane height visibly",
        ],
    ),
    _spec(
        "victorian_glasshouse",
        "Victorian Glasshouse Conservatory",
        "An ornate white-painted wrought-iron and translucent glass conservatory resting on a low brick kneewall",
        [
            "rectangular red-brick perimeter kneewall with arched double entry doors on +Z",
            "curved iron-ribbed barrel-vault glass roof and side mullion bays",
            "central stepped wooden staging bench lined with terracotta potted plants",
            "ridged rooftop ventilation louver crest running down the spine",
        ],
        [
            "Brick kneewall rests flush on y=0 and supports every vertical iron rib cleanly with zero vertical separation",
            "Central staging bench sits centered inside the conservatory floor with clear aisle clearance from all four walls",
            "Potted plants sit directly on the bench tiers without clipping into the glass walls",
        ],
        "Bright botanical morning sunlight filtering through translucent tinted glass panes with crisp white rib highlights and soft green ambient fill",
        [
            "ui.addSlider('Vent Flap Angle', 0, 45, 15, 5, fn) tilting the hinged roof ridge vent panels open or closed",
            "ui.addToggle('Warm Grow Lights', false, fn) activating magenta-amber interior grow light strips along the nave",
        ],
    ),
    _spec(
        "nordic_aframe_cabin",
        "Nordic A-Frame Timber Cabin",
        "A steep triangular Scandinavian A-frame timber cabin perched on a low wooden deck surrounded by snowy pines",
        [
            "elevated cedar deck resting on six concrete pier footings",
            "steep triangular pitched metal roof extending down to deck eaves with overhanging timber rafters",
            "recessed glass gable front facade with mullion grid and wooden entry door",
            "exterior stacked stone chimney flue rising cleanly past the roofline and neatly stacked firewood rack",
        ],
        [
            "Concrete pier footings seat directly on y=0 supporting the timber deck beams flush underneath",
            "Front and back triangular gable walls tuck cleanly inside the pitched roof planes without protruding edges",
            "Stone chimney shaft hugs one sloped flank with its base grounded on y=0 and firewood rack positioned beside the deck without clipping",
        ],
        "Crisp winter dusk with pale indigo sky, snow-lit ambient bounce, and warm cozy golden interior glow shining through the A-frame windows",
        [
            "ui.addToggle('Fireplace Glow', true, fn) toggling warm interior hearth lighting and chimney ember glow",
            "ui.addSlider('Snow Depth', 0.0, 0.35, 0.12, 0.02, fn) adjusting roof and ground snow blanket thickness visibly",
        ],
    ),
    _spec(
        "medieval_castle_gatehouse",
        "Medieval Castle Gatehouse",
        "A fortified stone castle gatehouse with twin drum towers, battlements, and an articulated timber entrance bridge",
        [
            "twin symmetrical cylindrical stone drum towers with corbeled crenellated parapets",
            "central recessed gothic archway housing a vertical iron lattice portcullis",
            "hinged timber plank bridge deck with iron chains anchored to upper wall slots",
            "stone causeway flanks and twin iron wall torches flanking the arch",
        ],
        [
            "Both drum towers and the central gate wall stand flush on y=0 in strict left-right X symmetry",
            "Portcullis grid aligns cleanly within the arched stone jambs without passing through the side tower masonry",
            "Hinged bridge pivots along the lower sill edge so it lies flush at y=0.1 when lowered and clears the towers when raised",
        ],
        "Dramatic overcast highland daylight with directional side sunlight highlighting rough masonry relief and flickering warm orange wall sconces",
        [
            "ui.addSlider('Bridge Lift', 0, 75, 10, 5, fn) hinging the entrance bridge deck upward and shortening chains visibly",
            "ui.addSlider('Portcullis Raise', 0, 100, 60, 5, fn) sliding the iron gate grid vertically inside the archway",
        ],
    ),
    _spec(
        "lakeside_torii_shrine",
        "Lakeside Torii Gate Shrine",
        "A vermilion Shinto torii gate rising at the edge of a stone-paved lakeside walkway flanked by carved granite lanterns",
        [
            "curved vermilion top kasagi lintel and lower nuki tie beam with central inscribed plaque",
            "twin slightly canted round columns anchored in dark granite base pedestals",
            "flagstone causeway leading from y=0 shore into a calm reflective lake plane",
            "pair of symmetrical tiered carved stone toro lanterns flanking the approach",
        ],
        [
            "Granite column footings and flagstone causeway rest solidly on y=0 with no floating stones",
            "Nuki tie beam penetrates cleanly through both pillars and supports the central plaque directly beneath the curved kasagi cap",
            "Left and right stone lanterns sit equidistant from the central causeway centerline without overlapping the pillars",
        ],
        "Serene pink-gold sunrise reflection over misty indigo water with warm glowing lantern fireboxes and long morning shadows",
        [
            "ui.addSlider('Sunrise Elevation', 5, 55, 16, 2, fn) shifting directional sun height and sky gradient from dawn to daylight",
            "ui.addToggle('Lantern Flames', true, fn) illuminating warm amber cores inside both flanking stone lanterns",
        ],
    ),
    _spec(
        "desert_adobe_courtyard",
        "Desert Adobe Courtyard Villa",
        "A stepped Southwestern Pueblo-style terracotta adobe villa wrapping an open sunlit courtyard with a tiled water fountain",
        [
            "two-story stepped stucco-terracotta walls with projecting round cedar viga roof beams",
            "shaded timber pergola veranda with four square posts along one courtyard wing",
            "central octagonal blue-tiled courtyard fountain basin with stepped water spout",
            "leaning wooden access ladder connecting the lower terrace to the upper parapet roof",
        ],
        [
            "Main adobe walls, pergola posts, and octagonal fountain rest flush on the y=0 courtyard paving",
            "Cedar viga beams protrude evenly along the upper parapet frieze without floating detached from walls",
            "Wooden roof ladder feet rest on the terrace slab while its top rails lean cleanly against the second-story wall edge",
        ],
        "High-contrast desert afternoon sun casting deep cool-violet architectural shadows against warm ochre stucco walls",
        [
            "ui.addSlider('Sun Hour', 8, 19, 15, 0.5, fn) sweeping sun direction and color warmth from morning through sunset",
            "ui.addToggle('Fountain Flow', true, fn) toggling the glistening water tier and spray droplets in the courtyard basin",
        ],
    ),
    _spec(
        "alpine_covered_viaduct",
        "Alpine Covered Timber Viaduct",
        "A classic New-England and Alpine style enclosed wooden truss bridge spanning a rocky creek bed between stone abutments",
        [
            "pair of battered masonry abutments anchored firmly at opposing banks",
            "exposed timber deck stringers with latticed side truss walls and side viewing cutouts",
            "steep gabled shingle roof with overhanging triangular portals at both ends",
            "shallow rocky river bed lined with rounded boulders beneath the clear span",
        ],
        [
            "Stone abutments and river boulders rest solidly on y=0 with clear vertical air clearance beneath the bridge underside",
            "Truss walls stand directly on the bridge deck edges and carry the gabled roof symmetrically along the span axis",
            "Entry portals frame the wooden roadway cleanly with zero clipping between road planks and masonry abutments",
        ],
        "Crisp autumn mountain sunlight with warm golden foliage accents on the banks and soft cool shadows under the covered roof",
        [
            "ui.addToggle('Roof Cutaway', false, fn) toggling one roof slope translucent so the internal timber truss structure is clearly visible",
            "ui.addToggle('Interior Lanterns', true, fn) lighting warm pendant lanterns hung down the center ridge beam",
        ],
    ),
    _spec(
        "venetian_brick_campanile",
        "Venetian Brick Campanile",
        "A tall Venetian square red-brick bell tower rising from a stone piazza platform topped by an arched marble loggia and pyramidal spire",
        [
            "square fluted-pilaster red-brick shaft resting on a stepped Istrian stone podium",
            "open white-marble arched belfry loggia with four corner piers and central bronze bell",
            "steep terracotta-and-copper pyramidal spire crowned by a gilded finial sphere",
            "piazza stone paving bordered by four low carved stone bollard posts",
        ],
        [
            "Piazza platform and bollard posts sit flush on y=0 with the brick shaft centered squarely atop the podium",
            "Marble belfry loggia and pyramidal spire stack concentrically with zero air gaps and accurate pilaster symmetry on all four faces",
            "Hanging bronze bell suspends cleanly from the belfry crossbeam inside the arched openings without intersecting the piers",
        ],
        "Warm Mediterranean late-afternoon sunlight turning the brick face burnt orange against a clear azure zenith",
        [
            "ui.addSlider('Bell Swing', -35, 35, 12, 5, fn) swinging the bronze belfry bell visibly inside the open arches",
            "ui.addToggle('Sunset Facade Glow', false, fn) shifting sunlight to dramatic low golden-hour uplighting with piazza lamps",
        ],
    ),
    _spec(
        "roman_triumphal_arch",
        "Roman Triumphal Arch",
        "A monumental travertine marble triple-bay Roman triumphal arch standing on a broad ceremonial stone plaza",
        [
            "massive central semicircular barrel vault flanked by two smaller symmetrical side arches",
            "four projecting fluted Corinthian-style engaged columns on stepped pedestals on both front and back faces",
            "heavy sculpted entablature cornice and rectangular attic inscription block",
            "ceremonial travertine paving apron with flanking stone curb blocks",
        ],
        [
            "All four pier bases and column pedestals sit flat on the y=0 travertine plaza in exact bilateral X and Z symmetry",
            "Engaged columns contact the piers cleanly with capitals supporting the continuous horizontal entablature without gaps",
            "Attic crown block centers directly over the entablature so front and rear faces are equally finished",
        ],
        "Bright classical Mediterranean sun casting crisp coffered vault shadows and subtle warm limestone bounce lighting",
        [
            "ui.addSlider('Sun Angle', 15, 165, 55, 5, fn) orbiting directional sunlight to highlight arch depth and pilaster relief",
            "ui.addToggle('Night Uplights', false, fn) switching to warm ground uplight spotlights grazing all four marble piers",
        ],
    ),
    _spec(
        "dutch_gable_townhouse",
        "Dutch Stepped-Gable Canal House",
        "A narrow historic Amsterdam red-brick canal townhouse featuring a stepped gable, projecting hoist beam, and wrought-iron stoop",
        [
            "three-story narrow brick facade with recessed white-framed multi-pane windows",
            "ornate stepped brick top gable capped by stone coping slabs and projecting black hoist beam",
            "raised front stone stoop stairs with wrought-iron handrail and paneled green door",
            "cobblestone canal quay sidewalk with timber mooring bollard and bicycle rack rail",
        ],
        [
            "Quay sidewalk, stoop foundation, and brick townhouse ground wall rest cleanly on y=0",
            "Front stoop stairs align directly with the recessed front doorway threshold without clipping the facade windows",
            "Stepped gable tiers step inward symmetrically to the top coping cap with the hoist beam anchored under the apex",
        ],
        "Soft Northern European afternoon daylight with crisp white window frame contrast and warm interior glow behind upper panes",
        [
            "ui.addToggle('Window Lights', true, fn) lighting warm amber interiors behind the three floors of recessed windows",
            "ui.addSlider('Hoist Crate Height', 0.5, 4.5, 2.2, 0.2, fn) raising or lowering a wooden cargo crate suspended from the gable hoist beam",
        ],
    ),
    _spec(
        "greek_peristyle_rotunda",
        "Classical Marble Peristyle Rotunda",
        "A circular ancient Greek tholos rotunda with twelve fluted Doric columns encircling a carved marble altar brazier",
        [
            "three-tier concentric circular marble stylobate platform",
            "ring of twelve evenly spaced fluted marble columns with echinus capitals",
            "circular coffered stone ring entablature topped by a low conical tiled roof",
            "central bronze tripod fire brazier standing on a round mosaic floor inlay",
        ],
        [
            "Circular three-step stylobate rests flat on y=0 with all twelve columns seated symmetrically on the top step perimeter",
            "Ring entablature and conical roof rest flush atop all twelve column capitals with zero vertical offset",
            "Central bronze tripod brazier stands dead-center on the inner floor without blocking the column walkway",
        ],
        "Warm Aegean sunset sunlight grazing the marble colonnade while the central tripod brazier casts a flickering amber inner glow",
        [
            "ui.addToggle('Brazier Flame', true, fn) lighting or extinguishing the glowing ember core and warm point light in the tripod",
            "ui.addSlider('Roof Elevation', 0, 1.5, 0, 0.1, fn) lifting the conical roof cleanly into an exploded architectural cutaway view",
        ],
    ),
    _spec(
        "modern_cantilever_villa",
        "Modernist Cantilevered Hillside Villa",
        "A sleek contemporary concrete-and-glass residence with an upper white volume cantilevering dramatically over a turquoise lap pool",
        [
            "grounded dark board-formed concrete lower plinth volume with recessed entry patio",
            "cantilevered upper white cantilevered living box with floor-to-ceiling tinted glass mullions",
            "flush turquoise tiled reflection lap pool edged with warm teak decking",
            "minimalist poolside sun lounger pair and slender structural steel support column",
        ],
        [
            "Lower concrete core and teak pool terrace sit solidly on y=0 without sinking beneath the ground plane",
            "Upper cantilevered box rests solidly across the lower concrete core and slender corner steel post with zero air gap",
            "Pool loungers sit flat on the teak deck outside the pool water edge without clipping the cantilevered overhang",
        ],
        "Golden architectural twilight with warm 3000K interior ceiling washes glowing through large windows and cool cyan underwater pool illumination",
        [
            "ui.addToggle('Pool & Interior Lights', true, fn) switching between crisp daylight and illuminated dusk twilight",
            "ui.addSlider('Brise-Soleil Louvers', 0, 90, 30, 5, fn) rotating the vertical facade privacy sun-louvers open or shut",
        ],
    ),
    _spec(
        "gothic_rose_chapel",
        "Gothic Rose-Window Chapel",
        "A limestone Gothic chapel front and nave section featuring stepped flying buttresses, twin spire pinnacles, and radial stained-glass tracery",
        [
            "stepped limestone nave facade with pointed central portal and double oak doors",
            "circular recessed radial rose window with stone mullions and glowing colored stained-glass panes",
            "twin corner buttress towers crowned by slender spire pinnacles",
            "steep pitched slate nave roof running back behind the gable parapet",
        ],
        [
            "Chapel foundation plinth and buttress bases rest flush on y=0 in strict bilateral symmetry",
            "Rose window ring frames cleanly inside the central upper wall above the pointed portal without overlapping the door arch",
            "Twin flanking pinnacles align directly over the corner buttress shafts while the slate roof sits behind the front gable",
        ],
        "Atmospheric twilight blue sky contrasted by glowing jewel-toned stained glass backlit from inside the chapel nave",
        [
            "ui.addSlider('Rose Backlight', 0.2, 3.0, 1.6, 0.2, fn) modulating interior stained-glass luminance and colored spill light",
            "ui.addToggle('Open Oak Doors', false, fn) swinging both hinged chapel entrance doors inward to reveal the lit nave",
        ],
    ),
    _spec(
        "courtyard_ribbed_kiosk",
        "Courtyard Ribbed-Dome Kiosk",
        "An ornate four-arched stone courtyard kiosk crowned by a fluted turquoise-and-gold ribbed dome over an octagonal reflection basin",
        [
            "raised square stone terrace with inset shallow octagonal turquoise reflection basin",
            "four massive corner sandstone piers bridged by pointed arches on all four sides",
            "fluted turquoise-glazed bulbous dome resting on a carved octagonal drum with gilded finial",
            "four decorative brass corner urn planters placed at the terrace corners",
        ],
        [
            "Stone terrace rests flat on y=0 with all four corner piers seated symmetrically around the central basin",
            "Octagonal transition drum and fluted ribbed dome center strictly over the four arch crowns with zero floating gap",
            "Four brass urn planters sit squarely on the outer terrace corners outside the pier footprints",
        ],
        "Warm desert twilight gold reflecting softly off the glazed dome ribs and rippling courtyard water basin",
        [
            "ui.addSlider('Dome Lighting', 0, 2.5, 1.2, 0.1, fn) adjusting warm interior pendant illumination beneath the ribbed dome",
            "ui.addButton('Cycle Palette', fn) cycling the glazed dome tile finish between turquoise, cobalt, and emerald ceramic",
        ],
    ),
    _spec(
        "rooftop_barrel_watertower",
        "Rooftop Timber Water Tower",
        "An iconic New York brick tenement rooftop parapet supporting a steel cross-braced trestle and banded cedar barrel water tank",
        [
            "flat gravel-and-tar brick rooftop deck bordered by stepped stone parapet walls and access hatch",
            "four angled dark-steel trestle legs with X-cross bracing bolted to concrete roof pads",
            "cylindrical cedar-stave water tank encircled by taut dark iron tension hoops",
            "conical weathered-shingle roof cap and vertical side maintenance ladder",
        ],
        [
            "Rooftop base block sits solidly at y=0 with concrete pads and all four trestle legs seated directly on the roof slab",
            "Wooden barrel tank rests flush atop the steel girder platform without overhanging or clipping the roof hatch",
            "Side steel ladder anchors cleanly from the roof deck up to the conical tank rim without intersecting the tank hoops",
        ],
        "Crisp golden-hour urban light casting crisp diagonal trestle shadows across the brick parapet and cedar staves",
        [
            "ui.addSlider('Sun Low Angle', 10, 70, 28, 3, fn) adjusting golden-hour sun elevation and rooftop shadow stretch",
            "ui.addToggle('Warning Beacon', true, fn) toggling the red rooftop aviation obstruction light atop the conical finial",
        ],
    ),
    _spec(
        "art_deco_cinema_marquee",
        "Art Deco Cinema Entrance & Marquee",
        "A 1930s Art Deco theater facade with vertical fluted limestone pilasters, illuminated stepped marquee canopy, and brass ticket booth",
        [
            "stepped cream-limestone and black-granite theater facade with golden chevron frieze",
            "cantilevered trapezoidal illuminated marquee canopy ringed with warm chasing globe bulbs",
            "octagonal brass-and-glass central ticket booth flanked by twin entry doors",
            "red carpet runner bordered by four brass velvet-rope stanchions on the sidewalk",
        ],
        [
            "Sidewalk base, theater facade, ticket booth, and four rope stanchions sit flush on y=0",
            "Projecting marquee canopy attaches firmly to the facade wall well above the ticket booth roof with zero clipping",
            "Red carpet runner centers symmetrically along the Z-axis with stanchion pairs spaced evenly along both carpet edges",
        ],
        "Glamorous midnight-blue street night bathed in warm golden marquee bulb glow, brass specular highlights, and glowing vertical sign fin",
        [
            "ui.addToggle('Marquee Bulbs', true, fn) toggling illuminated marquee edge bulbs and vertical sign backlighting",
            "ui.addButton('Switch Color Theme', fn) cycling the neon accent trims between classic gold, ruby red, and deco teal",
        ],
    ),
    _spec(
        "swiss_balcony_chalet",
        "Swiss Balcony Timber Chalet",
        "A traditional Alpine chalet with a whitewashed stone base story, warm honey-timber upper floor, wraparound carved balcony, and wide overhanging eaves",
        [
            "whitewashed stone ground floor with recessed arched cellar door and wooden window shutters",
            "upper horizontal-log timber story wrapped by a cantilevered wooden balcony with balusters",
            "broad low-pitched gabled roof with deep exposed purlin overhangs and stone-weighted ridge",
            "three colorful flower-filled planter boxes mounted along the balcony rail",
        ],
        [
            "Ground stone story sits flat on y=0 with the timber upper story stacked seamlessly on top",
            "Wraparound balcony deck attaches flush at the floor seam with balusters connecting deck and top handrail cleanly",
            "Flower boxes mount flush against the outer balcony rail without floating or clipping into the shutters",
        ],
        "Clear crisp Alpine noon sunlight casting deep protective shadows beneath the wide timber eaves against bright mountain sky",
        [
            "ui.addToggle('Window Shutters Open', true, fn) swinging all hinged wooden window shutters open or closed",
            "ui.addToggle('Cozy Dusk Mode', false, fn) shifting to Alpine dusk with warm lit chalet windows and porch lamp",
        ],
    ),
    _spec(
        "mayan_stepped_pyramid",
        "Mesoamerican Stepped Stone Pyramid",
        "A monumental four-tier limestone stepped temple pyramid with a steep central balustrade staircase leading to a summit sanctuary",
        [
            "four concentric battered limestone tiers with recessed decorative corner panels",
            "steep central stone staircase ascending the +Z face framed by wide sloped balustrades",
            "flat-roofed rectangular summit temple chamber with triple doorway piers",
            "carved plaza perimeter terrace with twin low stone altar plinths flanking the stair base",
        ],
        [
            "Lowest pyramid tier and flanking plaza altars rest flat on y=0 with every upper tier centered strictly on the tier below",
            "Central staircase rises continuously from y=0 to the top platform edge with smooth balustrade contact and zero floating steps",
            "Summit sanctuary sits centered on the fourth tier platform directly aligned with the top stair landing",
        ],
        "Radiant tropical late-afternoon sunlight sculpting sharp geometric shadows across each stepped stone ledge",
        [
            "ui.addSlider('Sun Solstice Angle', 15, 165, 60, 5, fn) sweeping sun azimuth so shadow triangles march along the stair balustrade",
            "ui.addToggle('Ceremonial Braziers', false, fn) lighting twin glowing fire bowls at the summit temple entrance",
        ],
    ),
    _spec(
        "harbor_boathouse_jetty",
        "Timber Harbor Boathouse & Jetty",
        "A weathered coastal wooden boathouse resting on timber pilings over a calm harbor cove with an adjoining planked mooring jetty",
        [
            "grid of sturdy timber pilings supporting a planked wharf deck above translucent harbor water",
            "gabled weathered-wood boathouse shed with arched open boat-slip entrance and pitched metal roof",
            "moored wooden skiff resting gently on the water beside the jetty finger",
            "cast-iron mooring cleats, coiled rope post, and hanging gooseneck dock lamp",
        ],
        [
            "Harbor seabed sits at y=0 with calm water at y=0.35 and all timber pilings extending solidly from seabed into the wharf frame",
            "Boathouse walls rest flush on the wharf deck planks with the boat slip cut cleanly above the water surface",
            "Moored wooden skiff floats cleanly at water level beside the jetty without clipping any timber pilings",
        ],
        "Misty coastal dawn with soft rose-gold low sunlight reflecting across the water and a warm amber gooseneck lamp over the boathouse door",
        [
            "ui.addSlider('Tide Height', 0.2, 0.55, 0.35, 0.03, fn) raising or lowering the harbor water plane and moored skiff together",
            "ui.addToggle('Harbor Lamp', true, fn) toggling the glowing dock gooseneck lamp and interior boathouse light",
        ],
    ),
    _spec(
        "moorish_aqueduct_arcade",
        "Double-Tier Stone Aqueduct Arcade",
        "A monumental two-story Roman-Moorish stone aqueduct arcade spanning an arid valley floor with a water channel running along its crest",
        [
            "lower arcade of five tall battered masonry piers linked by semicircular stone arches",
            "upper rhythmic tier of ten narrower horseshoe-profile arches resting on a continuous stringcourse ledge",
            "recessed rooftop stone conduit trough carrying a shimmering blue water stream",
            "stepped sandy valley terrain plinth with dry scrub rocks flanking the pier footings",
        ],
        [
            "All five lower piers anchor solidly into the y=0 valley floor in evenly spaced collinear alignment along the X axis",
            "Continuous stringcourse cornice rests flush atop the lower arch crowns and supports all upper piers symmetrically",
            "Rooftop conduit walls and water plane align continuously along the full length of the upper crest with zero floating gaps",
        ],
        "Warm golden Spanish afternoon sun casting long rhythmic arched shadows across the dusty valley floor",
        [
            "ui.addSlider('Shadow Angle', 20, 160, 48, 5, fn) shifting sun direction to project dramatic elongated arcade shadows",
            "ui.addToggle('Aqueduct Water Flow', true, fn) toggling the glistening water level and ripple shimmer inside the top channel",
        ],
    ),
    _spec(
        "nordic_cedar_sauna_dock",
        "Floating Nordic Cedar Sauna Dock",
        "A minimalist slatted warm-cedar cube sauna sitting on a dark pontoon deck over a glassy Nordic lake with a panoramic glass front",
        [
            "buoyant dark-framed pontoon deck with flush slatted cedar floorboards over a lake surface",
            "compact slatted-cedar cubic sauna cabin with wide recessed panoramic glass window revealing interior wooden benches",
            "stainless-steel chimney pipe rising through the flat overhanging roof",
            "bent chrome lake diving ladder mounted on the front deck edge and wooden bucket with ladle",
        ],
        [
            "Pontoon base sits cleanly on the y=0 lake surface with the sauna walls resting flush on the wooden deck",
            "Interior tiered cedar benches sit inside the cabin behind the panoramic window without protruding through outer walls",
            "Diving ladder mounts firmly onto the front deck edge descending cleanly into the water without clipping the sauna cabin",
        ],
        "Serene Scandinavian blue-hour twilight with crisp pale sky reflection and rich warm amber interior glow inside the cedar sauna",
        [
            "ui.addToggle('Sauna Heater Glow', true, fn) warming the interior stove rocks and amber backlit cedar bench lighting",
            "ui.addToggle('Privacy Blinds', false, fn) sliding slatted wooden exterior shutter screens partway across the panoramic glass",
        ],
    ),
    # --- Val (2) ---
    _spec(
        "cast_iron_park_bandstand",
        "Cast-Iron Park Bandstand",
        "An octagonal Victorian wrought-iron park bandstand elevated on a red-brick podium with scalloped dome roof and brass music stands",
        [
            "raised octagonal red-brick podium with stone coping rim and front entry steps",
            "eight slender dark-green cast-iron columns with decorative curved corner brackets and fretwork railing",
            "scalloped copper-verdigris octagonal dome roof crowned by an ornate weathervane finial",
            "three arranged conductor and musician brass stands on the wooden stage floor",
        ],
        [
            "Brick podium and front stairs sit solidly on y=0 with all eight iron columns aligned cleanly atop the octagonal coping vertices",
            "Scalloped dome roof sits centered squarely over the column ring cornice with zero gap",
            "Three music stands rest flush on the inner timber stage deck spaced neatly without clipping the railings",
        ],
        "Sunny Sunday park afternoon with dappled warm sunlight, cool sky bounce on verdigris copper, and crisp railing shadows",
        [
            "ui.addToggle('String Festoon Lights', true, fn) lighting warm fairy bulb garlands strung between all eight columns",
            "ui.addSlider('Weathervane Heading', 0, 360, 45, 10, fn) rotating the rooftop brass weathervane arrow immediately",
        ],
    ),
    _spec(
        "moroccan_minaret_portal",
        "Moroccan Tiled Portal & Minaret",
        "A richly proportioned sandstone Moroccan courtyard portal flanked by patterned geometric tile friezes and a square lantern minaret tower",
        [
            "deeply recessed horseshoe archway portal framed by colorful geometric tile panels",
            "square sandstone minaret shaft rising beside the portal with recessed blind-arch relief",
            "crenellated gallery balcony topped by a smaller square lantern cupola and triple-orb gilded finial",
            "patterned courtyard apron with symmetrical flanking low colonnade bays",
        ],
        [
            "Portal wall, flanking colonnade bays, and minaret tower rest flush on the y=0 courtyard terrace without sibling overlap",
            "Minaret gallery parapet, upper lantern cupola, and triple-orb brass finial stack concentrically with exact vertical alignment",
            "Recessed horseshoe arch openings align cleanly through the portal wall thickness with finished rear masonry",
        ],
        "Rich Maghreb sunset lighting bathing warm carved sandstone in amber-rose tones with glowing turquoise tile contrast",
        [
            "ui.addSlider('Sunset Warmth', 0, 100, 70, 5, fn) shifting sunlight elevation and color temperature from noon gold to deep sunset",
            "ui.addToggle('Courtyard Lanterns', true, fn) illuminating suspended perforated brass lamps inside the portal arch and cupola",
        ],
    ),
    # --- Test (5 — STRICT ZERO OVERLAP WITH TRAIN/VAL!) ---
    _spec(
        "cantilevered_ski_jump_ramp",
        "Cantilevered Alpine Ski-Jump Ramp",
        "A dramatic sweeping alpine winter ski-jump inrun structure featuring a curved concrete-and-steel ramp descending from a glazed start cabin down to an upturned takeoff table, supported by angled trestle piers beside a freestanding judges' scoring booth",
        [
            "sloped snowy granite foundation terrace rising from y=0 with twin angled reinforced-concrete support piers",
            "sweeping curved concrete-and-steel ski-jump inrun chute with twin parallel ice-track grooves and transparent polycarbonate windshields",
            "elevated glazed start-gate cabin crowning the upper ramp crest with glowing countdown signal bar",
            "freestanding elevated timber-and-glass judges' scoring tower set cleanly beside the takeoff lip",
            "angled lower landing apron marked with red-and-blue distance-line stripes and floodlight stanchions",
        ],
        [
            "Foundation terrace, both angled concrete support piers, judges' tower plinth, and lower landing apron rest solidly on y=0",
            "Curved inrun chute connects continuously from the upper start cabin down through the pier saddles to the upturned takeoff table with zero floating segments",
            "Transparent windshields align continuously along both left and right edges of the curved ramp in strict bilateral symmetry",
            "Judges' scoring booth stands offset cleanly to one side of the takeoff lip with zero clipping against the ramp deck or light stanchions",
        ],
        "Crisp twilight alpine stadium illumination with cool cobalt mountain sky, glowing snow speculars, and dramatic white-amber floodlight beams",
        [
            "ui.addToggle('Night Stadium Floods', true, fn) switching between crisp alpine twilight floodlights and daytime overcast winter sun",
            "ui.addSlider('Start Gate Pitch', 20, 42, 32, 2, fn) adjusting the upper ramp launch elevation and updating pier saddle contact smoothly",
            "ui.addButton('Start Gate / Hero View', fn) switching the camera between the elevated hero 3/4 view and the dramatic skier start-gate viewpoint",
        ],
    ),
    _spec(
        "modern_sail_opera_house",
        "Waterfront Sail-Shell Opera House",
        "A sculptural waterfront performing-arts complex resting on a broad stepped granite harbor podium, crowned by three overlapping ribbed white-ceramic vaulted sail shells sheltering recessed bronze-mullioned glass curtain walls",
        [
            "broad two-tier stepped granite waterfront podium with ceremonial front entrance stairway descending cleanly to y=0",
            "three progressively taller overlapping ribbed parabolic white-ceramic acoustic sail shells aligned along the main hall axis",
            "recessed bronze-framed faceted glass curtain walls sealing the open front mouths beneath each vaulted sail shell",
            "perimeter harbor promenade apron with dark reflective water border and six aligned brass bollard lights",
        ],
        [
            "Harbor water apron and two-tier granite podium sit flat on y=0 with ceremonial front steps meeting the lower promenade seamlessly",
            "All three vaulted sail shells anchor firmly into dedicated concrete springing ribs atop the upper podium terrace with zero vertical gap",
            "Recessed bronze glass curtain walls fit cleanly inside each shell mouth without protruding beyond the shell ribs",
            "Six harbor bollard lights align at uniform intervals along the podium waterfront edge clear of the grand staircase",
        ],
        "Luminous golden-hour harbor twilight where warm interior foyer amber glows out through recessed glass curtains against cool pearl-white ceramic shells",
        [
            "ui.addToggle('Foyer Gala Glow', true, fn) illuminating warm amber theatrical uplighting inside the glazed concert halls and waterfront bollards",
            "ui.addSlider('Sunset Azimuth', 0, 360, 140, 10, fn) sweeping golden-hour harbor sunlight across the curved ceramic shell ribs",
            "ui.addSlider('Glass Transparency', 0.15, 0.80, 0.35, 0.05, fn) adjusting the curtain-wall glass opacity to inspect interior concert foyer geometry",
        ],
    ),
    _spec(
        "parabolic_aviation_hangar",
        "Parabolic Concrete Aviation Hangar",
        "A monumental mid-century thin-shell parabolic ribbed-concrete aircraft hangar facing a painted asphalt tarmac apron, fitted with multi-leaf sliding hangar blast doors, an attached flat-roofed operations annex, and twin roof beacon masts",
        [
            "painted concrete tarmac apron at y=0 marked with crisp yellow center taxiway guideline and clearance stripes",
            "monumental parabolic thin-shell concrete barrel vault reinforced externally by seven evenly spaced structural arch ribs",
            "four segmented corrugated-steel sliding hangar doors seated on an inlaid front floor guide track",
            "attached two-story glazed flight-operations control annex abutting the right flank of the hangar vault",
            "stylized geometric twin-engine light aircraft parked cleanly centered inside the open hangar bay",
        ],
        [
            "Tarmac apron, hangar parabolic springing walls, sliding door floor rail, and right-side operations annex sit firmly flush on y=0",
            "All seven external concrete arch ribs hug the parabolic vault shell concentrically at uniform Z spacing in strict left-right symmetry",
            "Four sliding steel hangar door leaves ride cleanly on the front track inside the vault opening without clipping the concrete arch or parked aircraft",
            "Operations annex attaches flush to the exterior flank of the vault with zero interior penetration into the main hangar bay",
        ],
        "Crisp bright airfield late-afternoon sunlight casting long ribbed shadow bands across the concrete apron while cool fluorescent hangar bay lights illuminate the interior",
        [
            "ui.addSlider('Hangar Doors Open', 0, 100, 65, 5, fn) sliding the four segmented steel blast door leaves outward symmetrically along the front floor track",
            "ui.addToggle('Interior Bay Lights', true, fn) toggling cool-white overhead industrial hangar fixtures and twin red roof obstruction beacons",
            "ui.addSlider('Aircraft Rollout', -2.0, 2.5, 0.0, 0.25, fn) rolling the stylized aircraft cleanly forward along the yellow apron centerline",
        ],
    ),
    _spec(
        "brutalist_concrete_amphitheater",
        "Brutalist Concrete Amphitheater",
        "A sculptural open-air brutalist concrete amphitheater featuring concentric stepped semicircular seating tiers facing a circular stage plinth sheltered by a ribbed cantilevered acoustic shell",
        [
            "five concentric semicircular stepped raw-concrete seating tiers divided by three radial stair aisles",
            "circular raised timber-and-concrete performance stage plinth at the focal center",
            "sweeping cantilevered ribbed-concrete acoustic shell arching cleanly behind and over the stage",
            "twin tall black-steel lighting masts flanking the rear stage perimeter with angled floodlight heads",
        ],
        [
            "Ground plaza slab, lowest seating tier, stage plinth, acoustic shell anchor base, and both light masts sit firmly on y=0",
            "All five semicircular seating tiers share the exact same focal center as the circular stage with radial stair aisles aligned symmetrically at -45, 0, and +45 degrees",
            "Ribbed concrete acoustic shell anchors directly behind the stage without clipping the stage floor or the twin side lighting masts",
            "Stage spotlights aim inward toward the stage center with visible volumetric light cones when switched on",
        ],
        "Architectural golden dusk with sharp brutalist concrete shadow geometry contrasted by crisp white-and-amber stage floodlights",
        [
            "ui.addToggle('Stage Spotlights', true, fn) toggling twin mast spotlights and stage floor highlight pools",
            "ui.addSlider('Canopy Rib Pitch', -12, 12, 0, 2, fn) tilting the cantilevered acoustic shell hood angle visibly",
            "ui.addButton('Stage View / Audience View', fn) alternating the camera between elevated hero 3/4 and conductor stage perspective",
        ],
    ),
    _spec(
        "glass_gorge_skywalk",
        "Glass-Floor Gorge Skywalk",
        "A dramatic horseshoe-shaped architectural observation skywalk projecting outward from twin concrete cliff anchor piers over a sculpted rocky gorge chasm",
        [
            "layered stratified rock cliffside massif rising from y=0 with a sheer drop-off face",
            "twin massive reinforced-concrete anchor piers embedded solidly into the upper cliff plateau",
            "horseshoe-shaped twin-box steel girder loop carrying translucent laminated glass walkway panels and brushed steel railing posts",
            "pair of diagonal overhead steel tension tie-back rods linking tall rear anchor masts to the outer skywalk rim",
        ],
        [
            "Rocky cliff massif sits on y=0 while both concrete anchor piers and rear tension masts seat flush onto the upper cliff ledge with zero floating parts",
            "Horseshoe steel girder loop aligns level across both concrete piers and projects cleanly beyond the cliff drop-off in strict left-right symmetry",
            "Glass walkway panels sit flush inside the steel box-girder frame while vertical railing stanchions contact the outer rim evenly all around the loop",
            "Diagonal tension tie-back rods connect accurately from the rear mast apexes to the mid-loop deck anchor clevises",
        ],
        "Crisp high-altitude sunset light with warm canyon rock bounce, gleaming steel girders, and subtle cyan edge reflections in the glass floor",
        [
            "ui.addSlider('Glass Tint Clarity', 0.15, 0.85, 0.35, 0.05, fn) adjusting the laminated walkway glass opacity from crystal clear to frosted cyan",
            "ui.addToggle('Rim Safety Lights', true, fn) illuminating warm amber handrail marker LEDs spaced along the horseshoe loop",
            "ui.addSlider('Sun Elevation', 8, 65, 24, 3, fn) moving sunset lighting angle across the gorge cliff face",
        ],
    ),
]


# ===========================================================================
# DOMAIN 2: INDOOR_DIORAMA (23 train, 2 val, 5 test = 30)
# ===========================================================================
INDOOR_DIORAMA_SPECS: list[dict[str, Any]] = [
    # --- Train (23) ---
    _spec(
        "architect_drafting_desk",
        "Architect Drafting Desk Corner",
        "A sunlit architectural studio corner featuring a tilted beechwood drafting table, articulated clamp lamp, blueprint storage tubes, and tall drafting stool",
        [
            "hardwood corner room diorama floor and two L-shaped wainscot walls",
            "tilted beechwood drafting table on twin A-frame trestle legs with wooden T-square and pinned blueprint sheet",
            "articulated brushed-metal swing-arm desk lamp clamped to the upper board edge",
            "four-legged round wooden drafting stool and standing cylinder tube rack holding rolled blueprints",
        ],
        [
            "Corner floor rests at y=0 with both studio walls rising seamlessly from the floor edges",
            "Drafting table trestle legs, stool legs, and blueprint tube stand rest flush on the hardwood floor with clear non-clipping spacing",
            "T-square, blueprint sheet, and desk lamp clamp align flush onto the tilted tabletop plane without floating or sinking through the board",
        ],
        "Bright north-facing studio daylight paired with a focused warm task spotlight from the articulated desk lamp",
        [
            "ui.addSlider('Board Tilt', 0, 40, 18, 2, fn) tilting the hinged tabletop surface along with its attached blueprint and T-square",
            "ui.addToggle('Desk Lamp', true, fn) switching the articulated task lamp spotlight and glowing bulb on or off",
        ],
    ),
    _spec(
        "espresso_bar_counter",
        "Artisan Espresso Bar Counter",
        "A boutique café espresso counter diorama with a veined marble slab, gleaming chrome espresso machine, glass pastry dome, and three wooden barstools",
        [
            "tiled floor and ribbed-oak front bar counter topped with a thick overhanging marble slab",
            "chrome dual-group espresso machine with twin portafilter handles, steam wand, and stacked ceramic cups",
            "wooden cake stand covered by a clear glass cloche dome holding colorful geometric pastries",
            "three matching swivel wood-and-black-steel barstools aligned evenly along the customer side",
        ],
        [
            "Bar counter carcass and all three barstools stand flush on the y=0 tiled floor with clear legroom clearance between stools and counter overhang",
            "Espresso machine base, ceramic cup stack, and pastry stand sit cleanly on the marble countertop surface with zero vertical gap or interpenetration",
            "Three barstools align collinearly with uniform spacing along the front counter edge",
        ],
        "Warm cozy café morning light with golden pendant spotlights over the marble counter and crisp chrome highlights",
        [
            "ui.addToggle('Café Night Ambiance', false, fn) dimming ambient daylight and illuminating warm under-counter strip and pendant lamps",
            "ui.addSlider('Stool Swivel', -45, 45, 0, 5, fn) rotating all three barstool seats visibly on their pedestals",
        ],
    ),
    _spec(
        "museum_pedestal_gallery",
        "Museum Pedestal Display Gallery",
        "A refined minimalist contemporary museum alcove showcasing three geometric sculptures inside illuminated glass vitrines surrounded by velvet rope stanchions",
        [
            "polished concrete gallery floor and recessed charcoal feature backdrop wall with ceiling track light bar",
            "three staggered height matte-white plinths topped with distinct sculptural forms (twisted torus knot, faceted crystal, nested rings) under glass hoods",
            "four brass stanchion posts connected by curved burgundy velvet ropes framing the display zone",
            "wooden gallery viewing bench centered opposite the feature wall",
        ],
        [
            "All three display plinths, four stanchion bases, and the viewing bench sit flush on the y=0 gallery floor with generous walk clearance",
            "Each sculpture rests squarely on its plinth top cap fully enclosed inside its glass vitrine without poking through the glass",
            "Catenary velvet ropes connect cleanly between adjacent brass stanchion collars",
        ],
        "Dramatic museum gallery lighting with dim architectural ambient fill and three focused ceiling track spotlights pooling on the vitrines",
        [
            "ui.addSlider('Track Spotlight', 0.2, 3.0, 1.8, 0.2, fn) adjusting brightness of the three gallery track spotlights",
            "ui.addToggle('Turntable Spin', true, fn) toggling smooth slow rotation of the central vitrine sculpture",
        ],
    ),
    _spec(
        "carpenter_woodworking_bench",
        "Carpenter Woodworking Bench",
        "A craftsman's timber workshop corner featuring a heavy maple workbench with front screw vise, wall pegboard tool rack, wooden mallet, and sawbuck",
        [
            "heavy slatted-maple workbench on four braced legs with front cast-iron woodworker vise and lower storage shelf",
            "rear timber wall mounting a perforated pegboard organized with hand saw, square, chisels, and hanging mallet",
            "clamped timber plank workpiece with hand plane and wood-shaving curl accents on the benchtop",
            "low slatted wooden tool crate resting cleanly on the lower bench shelf",
        ],
        [
            "Workbench legs rest flat on the y=0 workshop floor while the pegboard mounts flush against the rear wall behind the bench",
            "Clamped plank, hand plane, and vise jaw make crisp solid contact on the maple benchtop with zero floating tools",
            "Hanging pegboard tools sit neatly in front of the pegboard face without clipping into each other or the wall",
        ],
        "Warm sunlit workshop window light raking across raw wood grain with a warm overhead industrial enamel shade lamp",
        [
            "ui.addSlider('Vise Open', 0.0, 0.35, 0.08, 0.02, fn) sliding the front vise jaw and screw handle outward visibly",
            "ui.addToggle('Overhead Shop Lamp', true, fn) toggling the warm conical work light directly over the benchtop",
        ],
    ),
    _spec(
        "vinyl_listening_nook",
        "Vinyl Record Listening Nook",
        "A warm mid-century hi-fi listening corner with a walnut credenza, belt-drive turntable, twin floorstanding speakers, and lounge armchair on a woven rug",
        [
            "walnut slatted credenza on splayed tapered legs holding stacked vinyl record sleeves in side cubbies",
            "wooden-plinth turntable with spinning black vinyl LP, metallic platter, and pivoted tonearm resting on the credenza",
            "pair of symmetrical wood-veneer floorstanding speakers on dark isolation plinths flanking the credenza",
            "mid-century tufted velvet lounge armchair and round low woven rug positioned in front",
        ],
        [
            "Credenza legs, both speaker plinths, rug, and armchair legs rest cleanly on y=0 with zero furniture-rug or speaker-credenza clipping",
            "Turntable sits centered flat on the credenza top surface with the tonearm pivoted above the LP groove without intersecting the platter",
            "Twin floorstanding speakers stand symmetrically left and right of the credenza angled slightly inward toward the armchair",
        ],
        "Golden late-evening living room warmth with soft amber floor-lamp light and gentle glowing amplifier VU meter accents",
        [
            "ui.addToggle('Play Record', true, fn) swinging the pivoted tonearm onto the vinyl groove and toggling LP spin",
            "ui.addSlider('Warm Lamp Dimmer', 0.2, 2.5, 1.4, 0.1, fn) dimming or brightening the warm ambient lounge lighting",
        ],
    ),
    _spec(
        "apothecary_herb_cabinet",
        "Vintage Apothecary Shelf Wall",
        "An antique mahogany apothecary counter backed by a towering grid of labeled wooden herb drawers and shelves of jewel-toned glass bottles",
        [
            "tall dark-mahogany multi-cubby apothecary wall cabinet with brass drawer pulls and upper bottle shelves",
            "front wooden dispensary counter slab with recessed panels",
            "array of varied-height amber, cobalt, and emerald glass apothecary jars with cork stoppers",
            "polished brass mortar with pestle and two-pan miniature apothecary balance scale resting on the counter",
        ],
        [
            "Wall cabinet base and front counter rest solidly on the y=0 parquet floor with clean walkway space between them",
            "Every glass bottle sits flat on its shelf ledge without clipping neighboring bottles or the cabinet back panel",
            "Mortar, pestle, and balance scale stand cleanly on the front counter slab with zero vertical gap",
        ],
        "Warm candlelit Victorian study illumination casting amber highlights through translucent colored glass bottles",
        [
            "ui.addSlider('Drawer Pullout', 0.0, 0.35, 0.12, 0.02, fn) sliding three featured apothecary drawers outward from the wall cabinet",
            "ui.addToggle('Shelf Backlights', true, fn) illuminating warm recessed shelf strips making colored glass jars glow",
        ],
    ),
    _spec(
        "hinoki_sushi_counter",
        "Hinoki Sushi Counter Alcove",
        "A serene minimalist Japanese timber sushi bar featuring a thick pale hinoki wood slab counter, curved glass chilled display case, and three slatted stools",
        [
            "thick single-slab pale hinoki wood L-counter on dark slate base plinth with tiled rear alcove wall",
            "angled glass refrigerated neta display case housing neat geometric sushi rolls on cedar geta boards",
            "three matching minimalist slatted oak counter stools aligned cleanly along the front apron",
            "ceramic stoneware teacups, soy dipping dishes, and lacquered chopstick rests arranged per seat",
        ],
        [
            "Counter base plinth and all three slatted stools rest flush on y=0 with even spacing and no stool-counter clipping",
            "Glass display case, cedar serving boards, teacups, and chopstick rests sit flush on top of the hinoki slab with zero floating tableware",
            "Rear shoji-screen wall panel mounts cleanly behind the chef workspace",
        ],
        "Soft warm Japanese paper-lantern glow casting gentle golden tones across pale hinoki timber and ceramic glazes",
        [
            "ui.addToggle('Shoji Backlight', true, fn) glowing warm diffused amber light through the rear latticed shoji panels",
            "ui.addSlider('Case Frost', 0.1, 0.6, 0.22, 0.05, fn) adjusting the chilled glass display case translucency",
        ],
    ),
    _spec(
        "patisserie_cake_showcase",
        "Patisserie Cake Showcase Corner",
        "A Parisian pastel patisserie interior corner with checkered marble flooring, a curved brass-framed pastry vitrine, tiered cake stands, and a chalkboard easel",
        [
            "black-and-cream checkered bistro floor with pastel mint paneled rear wall",
            "curved-glass brass-framed refrigerated pastry display cabinet with two illuminated interior glass shelves",
            "assortment of layered geometric frosted layer cakes, macarons, and tarts on porcelain pedestals inside",
            "A-frame wooden sidewalk menu easel standing beside the showcase counter",
        ],
        [
            "Display cabinet plinth and A-frame easel feet sit flush on the y=0 checkered floor without overlapping",
            "Porcelain pedestals and cakes sit directly on the two interior glass shelves completely contained inside the curved glass enclosure",
            "Chalkboard easel legs spread symmetrically with a connecting chain bar and angled menu face",
        ],
        "Bright sunny Parisian café daylight accented by crisp warm LED display lighting inside the pastry shelves",
        [
            "ui.addToggle('Showcase Shelf Lights', true, fn) toggling bright warm display strip illumination inside the pastry cabinet",
            "ui.addButton('Swap Cake Flavors', fn) cycling pastry frosting palettes between berry-cream, pistachio-gold, and chocolate-hazelnut",
        ],
    ),
    _spec(
        "painter_easel_atelier",
        "Artist Easel Studio Corner",
        "A light-filled loft painting corner with a tall wooden H-frame studio easel holding a vivid abstract geometric canvas, rolling paint taboret, and brush jars",
        [
            "wooden plank studio floor with angled corner loft wall and tall grid-mullion skylight window frame",
            "sturdy beechwood studio H-frame easel supporting a framed colorful geometric abstract canvas on its ledge",
            "rolling two-tier wooden paint taboret cart holding a kidney palette with colorful paint mounds and ceramic brush jar",
            "two spare stretched canvases leaning neatly against the side studio wall",
        ],
        [
            "Easel base runners, rolling taboret casters, and leaning canvases touch the y=0 studio floor cleanly without clipping",
            "Main framed canvas rests firmly on the easel horizontal tray ledge aligned parallel to the easel mast",
            "Palette and brush jar sit squarely on the taboret top tray with paintbrush handles rising out of the jar",
        ],
        "Crisp directional natural skylight streaming diagonally across the canvas texture with soft cool fill shadows",
        [
            "ui.addSlider('Easel Canvas Height', -0.25, 0.35, 0.0, 0.05, fn) sliding the easel ledge and mounted painting up or down the central mast",
            "ui.addSlider('Skylight Time', 8, 18, 11, 0.5, fn) sweeping the directional skylight angle and color warmth across the studio",
        ],
    ),
    _spec(
        "hearthside_reading_nook",
        "Hearthside Reading Nook",
        "A cozy brick-hearth reading corner with a recessed fireplace mantel, glowing logs, deep wingback armchair, round leather ottoman, and brass floor lamp",
        [
            "red-brick chimney breast with recessed firebox, carved timber mantel shelf, framed mirror, and glowing stacked fire logs",
            "plush deep-green wingback armchair angled toward the hearth with matching round ottoman",
            "tall arched brushed-brass reading floor lamp with fabric shade curving beside the chair",
            "wrought-iron fireside log cradle and braided circular hearth rug",
        ],
        [
            "Hearth base, brick chimney, rug, armchair legs, ottoman, log cradle, and lamp base all rest solidly on y=0 with clean spatial separation",
            "Glowing fire logs sit neatly inside the recessed firebox hearth without protruding through the brick surround",
            "Mantel mirror and candlestick accents rest flat atop the timber mantel ledge flush against the chimney breast",
        ],
        "Intimate evening warmth dominated by flickering orange fireplace light and a warm downward pool from the brass reading lamp",
        [
            "ui.addSlider('Fire Intensity', 0.0, 3.0, 1.8, 0.2, fn) controlling firebox flame cones, ember emissive glow, and warm flicker light",
            "ui.addToggle('Reading Lamp', true, fn) toggling the brass floor lamp bulb and downward reading spotlight",
        ],
    ),
    _spec(
        "tailor_fitting_parlor",
        "Bespoke Tailor Fitting Room",
        "An upscale Savile Row tailoring parlor corner with a linen-draped dressmaker mannequin on a turned tripod, tri-fold beveled mirrors, and fabric bolt shelf",
        [
            "circular raised wooden fitting podium centered in front of a hinged tri-fold walnut standing mirror",
            "sculpted torso dressmaker mannequin on a turned dark-wood tripod pole stand with brass finial",
            "tall open shelving unit stocked with neatly stacked cylindrical wool fabric bolts in navy, camel, and burgundy",
            "compact round side table holding a red velvet pincushion and brass tailoring shears",
        ],
        [
            "Fitting podium, tri-fold mirror panels, fabric shelf, and side table sit flush on y=0 without overlapping",
            "Mannequin tripod base stands dead-center atop the circular wooden podium without clipping the side mirror wings",
            "Fabric bolts stack cleanly inside individual shelf bays while pincushion and shears rest flat on the side table",
        ],
        "Warm boutique showroom lighting with soft overhead sconces and crisp specular sheen on walnut trim and brass fittings",
        [
            "ui.addSlider('Mirror Wing Angle', 0, 55, 25, 5, fn) hinging both outer mirror panels symmetrically inward or outward",
            "ui.addSlider('Mannequin Rotate', 0, 360, 20, 10, fn) spinning the torso mannequin on its central spindle",
        ],
    ),
    _spec(
        "pottery_throwing_studio",
        "Pottery Throwing Studio",
        "An artisan ceramics studio corner featuring an electric potter's wheel with wet clay vessel, wooden wedging table, and slatted drying rack lined with stoneware vases",
        [
            "electric potter's wheel on three tubular legs with circular splash pan, aluminum wheelhead, and lathe-formed clay vase",
            "low three-legged wooden potter's stool positioned ergonomically beside the foot pedal",
            "tall slatted pine drying rack holding six distinct lathe-turned ceramic vases and bowls on three tiers",
            "compact wooden worktable holding a water bucket and stack of clay bricks",
        ],
        [
            "Potter's wheel legs, stool, foot pedal, drying rack posts, and worktable stand flush on the y=0 studio floor with zero clipping",
            "Wet clay vessel centers precisely on the spinning aluminum wheelhead inside the splash pan",
            "All six stoneware vases rest directly on the drying rack slats with balanced spacing across the three tiers",
        ],
        "Soft natural side studio sunlight highlighting glossy wet clay and matte terracotta ceramic surfaces",
        [
            "ui.addSlider('Wheel RPM', 0, 120, 45, 5, fn) adjusting wheelhead rotation speed and immediately advancing vessel pose",
            "ui.addButton('Cycle Glaze Style', fn) cycling the drying rack pottery finishes between raw terracotta, celadon green, and cobalt speckle",
        ],
    ),
    _spec(
        "horologist_watchmaker_desk",
        "Horologist Watchmaker Desk",
        "A precision Swiss watchmaker bench featuring raised lipped desk edges, armrest pads, brass magnifying swing lamp, compartmentalized gear tray, and glass clock dome",
        [
            "raised-rim oak watchmaker bench with twin flanking drawer pedestals and padded forearm rests",
            "pivoting brass magnifying lamp arm overhanging the central green cutting mat",
            "glass bell-jar dust dome enclosing a miniature brass pocket-watch movement on a turned wood base",
            "divided wooden component tray displaying brass gears and miniature screwdrivers beside a swivel task chair",
        ],
        [
            "Desk drawer pedestals and swivel task chair base rest solidly on y=0 with clean clearance for the chair under the kneehole",
            "Green mat, glass bell jar, component tray, and lamp base sit directly on the raised desktop surface without floating",
            "Pocket-watch movement centers neatly inside the glass bell jar with zero clipping against the glass dome wall",
        ],
        "Focused warm-white precision workbench spotlight illuminating gleaming brass micro-gears against rich dark oak shadows",
        [
            "ui.addSlider('Magnifier Swing', -40, 40, 0, 5, fn) swinging the articulated brass magnifier arm over the workbench",
            "ui.addToggle('Lift Bell Jar', false, fn) smoothly raising the glass dust dome vertically off the pocket-watch movement",
        ],
    ),
    _spec(
        "houseplant_sunroom_bay",
        "Indoor Houseplant Sunroom Bay",
        "A bright bay-window sunroom corner filled with a stepped cedar plant ladder, varied terracotta and ceramic planters with geometric botanical foliage, and a brass watering can",
        [
            "angled white-mullion sunroom window wall backing a light oak plank floor with woven jute mat",
            "three-tier A-frame cedar plant ladder shelf holding six varied potted succulents, cacti, and leafy plants",
            "large ribbed terracotta floor planter holding a tall multi-stem stylized rubber plant",
            "long-spout brushed-brass watering can and low wooden potting stool",
        ],
        [
            "Plant ladder legs, large floor planter, jute mat, and potting stool rest flush on y=0 without clipping the bay window wall",
            "All six smaller planters sit flat on the three cedar ladder shelves with clean headroom beneath the upper shelf boards",
            "Brass watering can sits centered atop the low wooden potting stool with zero vertical gap",
        ],
        "Cheerful warm morning sunbeams streaming through the bay window mullions casting soft grid shadows across the oak floor",
        [
            "ui.addSlider('Sunbeam Angle', 15, 75, 38, 3, fn) shifting sunlight angle through the sunroom window mullions",
            "ui.addButton('Pot Color Palette', fn) cycling ceramic pot glazes between warm terracotta, sage-cream, and midnight-ochre",
        ],
    ),
    _spec(
        "chemistry_reagent_bench",
        "Classic Chemistry Lab Bench",
        "A vintage university chemistry laboratory benchtop equipped with a metal retort stand, glass round-bottom flasks, coiled condenser, and elevated reagent bottle shelf",
        [
            "black epoxy-topped oak laboratory bench on framed cabinets with elevated rear reagent shelf",
            "steel retort ring stand clamping a round-bottom boiling flask over a glowing blue Bunsen burner flame",
            "connected glass distillation tube leading to a conical Erlenmeyer receiving flask with glowing emerald liquid",
            "wooden test-tube rack holding five tinted glass tubes and tall laboratory swivel stool",
        ],
        [
            "Lab bench cabinet and swivel stool sit flush on y=0 with clear space in front of the bench",
            "Retort base plate, Bunsen burner, receiving flask, and test-tube rack sit solidly on the black benchtop with zero vertical gap",
            "Boiling flask clamps squarely centered directly above the Bunsen burner nozzle with the angled glass bridge meeting both flask necks cleanly",
        ],
        "Clean academic laboratory lighting contrasted by bright blue Bunsen flame glow and vibrant luminous amber/emerald liquid flasks",
        [
            "ui.addToggle('Bunsen Burner', true, fn) toggling the glowing cyan burner flame cone and warming liquid emissive intensity",
            "ui.addSlider('Liquid Hue', 0, 360, 145, 15, fn) shifting the chemical solution colors inside the flasks and test tubes visibly",
        ],
    ),
    _spec(
        "library_ladder_bookwall",
        "Library Bookshelf & Rolling Ladder",
        "A grand walnut private library alcove featuring floor-to-ceiling bookcases packed with colorful hardcover rows, a sliding brass rail rolling ladder, and a green-lamp reading table",
        [
            "two-bay floor-to-ceiling dark walnut bookcase wall divided into five shelves packed with varied-height colorful book blocks",
            "continuous horizontal brass rail bar supporting a leaning wooden rolling ladder hooked cleanly at top",
            "compact mahogany reading table with classic green-glass banker's lamp and open hardcover book",
            "tufted leather library chair tucked cleanly beside the reading table on a patterned carpet",
        ],
        [
            "Bookcase plinth, carpet, reading table legs, and leather chair sit flat on y=0 with the ladder feet aligned parallel to the bookcase base",
            "Rolling ladder top hooks wrap directly onto the horizontal brass rail bar without detaching or clipping into book rows",
            "Every book row rests cleanly on its wooden shelf board while the banker's lamp and open book sit flush on the reading table",
        ],
        "Cozy wood-paneled study illumination anchored by the warm emerald-tinted glow of the green banker's desk lamp",
        [
            "ui.addSlider('Ladder Position', -1.8, 1.8, 0.4, 0.1, fn) rolling the hooked library ladder horizontally along the brass rail",
            "ui.addToggle('Banker Lamp', true, fn) switching the classic green-shaded desk lamp glow on or off",
        ],
    ),
    _spec(
        "diner_vinyl_booth",
        "Late-Night Diner Booth Set",
        "A nostalgic 1950s American chrome-and-cherry-red diner booth corner with opposing ribbed vinyl banquettes, chrome-banded Formica table, tabletop jukebox, and checkered tile floor",
        [
            "red-and-white checkered linoleum floor with chrome-trimmed tiled diner wall and neon accent bar",
            "two facing cherry-red ribbed vinyl banquette booths with padded seat cushions and high backrests",
            "central pedestal Formica table ringed with ribbed aluminum edge trim",
            "miniature chrome tabletop jukebox selector, twin ceramic coffee mugs, and hanging red enamel pendant lamp",
        ],
        [
            "Both opposing vinyl booths and the central pedestal table base sit solidly on y=0 in strict symmetry across the table centerline",
            "Tabletop jukebox and both coffee mugs rest flat on the Formica surface without clipping each other",
            "Hanging pendant lamp suspends cleanly over the table center with userData.floating = true",
        ],
        "Atmospheric neon-accented late-night diner glow combining warm pendant light over the table with cool magenta-cyan window neon",
        [
            "ui.addToggle('Neon Sign Glow', true, fn) toggling glowing pastel cyan and pink diner wall neon tubes",
            "ui.addButton('Jukebox Mood', fn) switching the jukebox glow and pendant lighting between warm classic amber and retro pink-teal",
        ],
    ),
    _spec(
        "tatami_tea_tearoom",
        "Tatami Tea Ceremony Room",
        "A tranquil traditional Japanese chashitsu tea room with bordered woven tatami mats, a recessed tokonoma scroll alcove, sunken brazier kettle, and lacquered tea tray",
        [
            "grid of four bordered straw-green tatami floor mats framed by dark cedar sill trim and shoji screen wall",
            "raised recessed tokonoma alcove holding a hanging calligraphy scroll and single minimalist ceramic flower vase",
            "sunken square charcoal hearth pit centered in the floor holding a cast-iron tetsubin kettle",
            "low black-lacquer serving tray with bamboo whisk, matcha bowl, and two flat zabuton floor cushions",
        ],
        [
            "Tatami floor deck sits cleanly at y=0 with dark cedar borders flush and shoji walls rising vertically along the back two edges",
            "Cast-iron kettle seats securely inside the framed hearth ring while the lacquer tray and both floor cushions rest flat on the tatami with no overlap",
            "Tokonoma vase sits flush on the raised alcove platform beneath the hanging scroll",
        ],
        "Calm diffused afternoon daylight filtering softly through translucent shoji paper screens with warm ember glow beneath the iron kettle",
        [
            "ui.addSlider('Shoji Slide', 0.0, 1.2, 0.3, 0.05, fn) sliding the front translucent shoji door panel open along its floor track",
            "ui.addToggle('Hearth Embers', true, fn) glowing warm orange charcoal embers beneath the cast-iron tea kettle",
        ],
    ),
    _spec(
        "audio_mixing_console",
        "Audio Mixing Control Desk",
        "A sleek music production control desk with a sloped 16-channel fader console, glowing meter bridge, angled studio monitor speakers on decoupled stands, and acoustic wall foam panels",
        [
            "ergonomic studio desk supporting a sloped dark-metallic mixing console with banks of sliding faders and glowing LED meter bridge",
            "pair of symmetrical two-way studio monitor speakers mounted on angled isolation stands flanking the console",
            "rear studio wall arrayed with geometric acoustic wedge diffuser panels",
            "five-caster ergonomic studio chair centered in front of the mixing desk",
        ],
        [
            "Studio desk legs, both speaker stands, and the five-caster chair rest solidly on the y=0 floor with zero clipping",
            "Mixing console sits flush atop the desk surface while both monitors angle symmetrically inward toward the chair listening position",
            "Rear acoustic wedge tiles mount evenly flush against the studio wall",
        ],
        "Moody modern recording studio lighting with dim indigo ambient fill, warm overhead console desk strip, and vibrant green-amber-red LED meters",
        [
            "ui.addSlider('Master Fader Level', 0, 100, 65, 5, fn) moving console fader caps upward and illuminating corresponding LED meter bars",
            "ui.addToggle('Studio Bias Light', true, fn) toggling cool cyan LED backlight behind the acoustic diffuser wall",
        ],
    ),
    _spec(
        "darkroom_enlarger_bench",
        "Film Photography Darkroom Bench",
        "An analog darkroom printing bay illuminated by red safelight, complete with a vertical column photo enlarger, three aligned chemical trays, and overhead drying film strip wire",
        [
            "stainless-steel wet benchtop on cabinets hosting three side-by-side ribbed chemical developing trays (developer, stop, fixer) with tinted liquid planes",
            "vertical geared-column photo enlarger with laminated baseboard, bellows head, and projecting lens cone",
            "overhead tension wire stringing three hanging translucent film negative strips with clips",
            "wall-mounted glowing ruby-red safelight dome lamp and darkroom countdown timer box",
        ],
        [
            "Darkroom bench cabinet rests solidly on y=0 with the enlarger baseboard, timer box, and all three trays seated flush across the benchtop with clean gaps",
            "Enlarger projection head aligns vertically over the center of its baseboard easel",
            "Overhead hanging film wire spans cleanly between side brackets and is tagged with userData.floating = true",
        ],
        "Distinctive crimson-red analog darkroom safelight illumination paired with a sharp white optical projection beam from the enlarger lens",
        [
            "ui.addSlider('Enlarger Height', 0.25, 0.95, 0.55, 0.05, fn) raising or lowering the enlarger lamp head along its vertical column and scaling the projected light patch",
            "ui.addToggle('Room Worklight', false, fn) toggling between authentic crimson safelight mode and neutral white inspection lighting",
        ],
    ),
    _spec(
        "florist_wrapping_island",
        "Florist Wrapping Island",
        "A charming European flower-shop work island with a zinc-topped table, galvanized buckets of vibrant geometric blooms, kraft paper dispenser, and wall ribbon rack",
        [
            "zinc-topped rustic timber work island with slatted lower shelf holding neatly stacked ceramic vases",
            "six staggered galvanized zinc buckets filled with colorful geometric tulip, sunflower, and rose clusters",
            "desktop kraft wrapping paper roll dispenser with tear bar and floral shears",
            "rear timber wall rack holding three horizontal wooden dowels threaded with pastel satin ribbon spools",
        ],
        [
            "Work island legs and floor flower buckets sit solidly on y=0 with clean spacing around the island",
            "Tabletop flower buckets, kraft paper dispenser, and shears rest flush on the zinc island surface without overlapping",
            "Ribbon spool dowels anchor cleanly into wall brackets with spools centered coaxially on each dowel",
        ],
        "Airy sunlit morning botanical shop lighting with soft pastel bounce light and bright specular reflections off zinc buckets",
        [
            "ui.addButton('Seasonal Bouquet Theme', fn) cycling flower cluster colors between spring pastel, golden summer, and autumn terracotta",
            "ui.addSlider('Spotlight Warmth', 0.5, 2.0, 1.2, 0.1, fn) brightening or softening the warm shop pendant illumination over the island",
        ],
    ),
    _spec(
        "jewelry_boutique_showcase",
        "Luxury Jewelry Showcase Counter",
        "An opulent boutique watch-and-jewelry counter featuring a beveled glass display vitrine over velvet-draped stands, gilded brass trim, backlit wall niches, and twin velvet customer chairs",
        [
            "cream-marble and brushed-brass display counter topped by a sealed low-iron glass showcase vitrine",
            "six angled velvet jewelry display busts and watch-cushion stands neatly arranged inside the glass case",
            "fluted charcoal rear boutique wall with three recessed warm-backlit display alcoves",
            "pair of symmetrical blush-velvet brass-legged customer chairs facing the counter",
        ],
        [
            "Showcase counter base, rear feature wall, and both velvet chairs rest flat on the y=0 herringbone floor with clear customer legroom",
            "All six velvet jewelry stands sit flush on the interior suede deck fully enclosed inside the glass vitrine",
            "Rear wall display alcoves align symmetrically behind the counter with centered miniature pedestals",
        ],
        "Refined luxury retail lighting with crisp warm-white pinpoint spotlights sparkling off metallic watch bezels and brass framing",
        [
            "ui.addToggle('Case Pin-Lights', true, fn) toggling crisp interior jewelry showcase LEDs and rear niche backlights",
            "ui.addButton('Velvet Cushion Color', fn) swapping interior suede deck and velvet displays between midnight navy, emerald, and burgundy",
        ],
    ),
    _spec(
        "chef_kitchen_island",
        "Modern Chef Kitchen Island",
        "A contemporary waterfall-stone kitchen island featuring an inset glass induction cooktop with gleaming copper stockpot, hanging brass pot rack, and two upholstered counter stools",
        [
            "sculpted white veined-stone waterfall island with dark walnut cabinet front and inset black induction cooktop",
            "gleaming hammered-copper stockpot with lid and maple cutting board with ceramic bowl on the island counter",
            "three matching matte-black dome pendant lamps suspended evenly along the island centerline",
            "pair of symmetrical walnut-and-tan-leather counter stools tucked cleanly at the breakfast overhang",
        ],
        [
            "Waterfall island sides and both counter stools stand solidly on y=0 with clear non-clipping clearance under the overhang",
            "Induction cooktop sits flush at counter height with copper pot and cutting board seated cleanly atop the surface",
            "Three overhead pendant lamps align collinearly above the island axis and are tagged with userData.floating = true",
        ],
        "Crisp bright architectural kitchen daylight balanced with warm downward cones from the three dome pendants",
        [
            "ui.addToggle('Induction Burner Glow', true, fn) glowing crimson induction ring elements beneath the copper stockpot",
            "ui.addToggle('Pendant Lights', true, fn) switching between crisp daylight and cozy evening pendant illumination",
        ],
    ),
    # --- Val (2) ---
    _spec(
        "medieval_chess_study",
        "Medieval Study Chess Table",
        "A carved oak parlor chess study featuring an inlaid 8x8 hardwood chessboard table, lathe-turned wooden chess pieces on exact squares, two carved chairs, and a triple brass candelabrum",
        [
            "carved dark-oak pedestal table inset with a sharp alternating 8x8 ivory-and-walnut chessboard grid",
            "twelve stylized lathe-turned chess pieces (kings, queens, rooks, knights/bishops, pawns) standing squarely on individual board tiles",
            "pair of symmetrical high-back upholstered study chairs placed on opposing sides of the table",
            "small side stand holding a three-branch brass candelabrum with glowing wax candles",
        ],
        [
            "Chess table pedestal, both opposing study chairs, and the candelabrum side stand rest flush on the y=0 plank floor with zero clipping",
            "Every chess piece rests cleanly at the exact center of its assigned board square with zero floating gaps or piece-to-piece overlap",
            "Opposing chairs align symmetrically across the central chessboard axis facing each other",
        ],
        "Warm flickering candlelit study ambiance with cool moonlight entering from an implied side window",
        [
            "ui.addButton('Advance Opening Move', fn) stepping a white knight and black pawn smoothly across exact board grid squares",
            "ui.addToggle('Candelabrum Flames', true, fn) toggling the three warm flickering candle flames and point light",
        ],
    ),
    _spec(
        "rimless_aquascape_stand",
        "Rimless Aquascape Cabinet Stand",
        "A serene modern nature-aquarium stand featuring a matte-slate cabinet, rimless low-iron glass tank filled with sculpted dragon-stone hardscape and lush aquatic stems, plus suspended LED light bar",
        [
            "minimalist matte-slate wooden aquarium cabinet resting on leveled feet beside an aluminum CO2 gas cylinder",
            "rimless clear-glass rectangular tank holding layered aqua-soil substrate, dramatic angled rock formations, driftwood branch, and green aquatic plant tufts",
            "brushed-aluminum overhead LED light bar suspended above the tank on twin slender stainless-steel hanger arms",
            "curved glass inflow/outflow lily pipes hooked over the side tank rim",
        ],
        [
            "Aquarium cabinet and flanking CO2 cylinder rest solidly on y=0 without clipping each other",
            "Rimless glass tank seats flush on top of the cabinet pad with all rocks, driftwood, and aquatic tufts grounded inside the substrate within glass bounds",
            "Overhead LED hanger arms bolt cleanly to the rear cabinet edge holding the light bar level above the water surface",
        ],
        "Radiant cool-white 6500K aquascape canopy light illuminating vibrant emerald water and casting crisp ripples onto a calm dark room floor",
        [
            "ui.addSlider('LED Spectrum', 0, 100, 60, 5, fn) shifting the overhead aquascape light between warm sunrise gold, crisp 6500K daylight, and cool moonlight blue",
            "ui.addToggle('CO2 Bubble Stream', true, fn) toggling rising shimmering micro-bubble particles inside the tank water",
        ],
    ),
    # --- Test (5 — STRICT ZERO OVERLAP WITH TRAIN/VAL!) ---
    _spec(
        "barbershop_grooming_chair",
        "Barbershop Grooming Chair Bay",
        "A classic vintage-inspired single-chair barbershop grooming station complete with a hydraulic swivel barber chair, marble vanity sink counter, lighted mirror, spinning striped barber pole, and rolling clipper cart",
        [
            "heavy circular chrome hydraulic pedestal chair with quilted leather seat, reclined backrest, curved armrests, and hinged steel footrest",
            "veined marble wall vanity counter with inset ceramic wash basin, chrome faucet, and tall arched mirror ringed by warm globe bulbs",
            "cylindrical red-white-and-blue helical striped glass barber pole mounted cleanly on the flanking wall",
            "two-tier rolling stainless-steel grooming cart holding metallic clippers, comb tray, and tonic bottles",
            "black-and-white tiled salon floor and dark wainscoting back wall",
        ],
        [
            "Salon floor sits flat at y=0 with the circular barber chair base, vanity cabinet plinth, and rolling cart casters seated flush with generous turning clearance",
            "Arched vanity mirror and helical barber pole mount flush onto the wainscoting wall surfaces with zero gap and no clipping into the marble counter",
            "Ceramic wash basin insets cleanly into the marble vanity top while clippers and tonic bottles sit squarely on the rolling cart tray",
            "Barber chair faces the vanity mirror symmetrically along the Z axis with its footrest clearing the floor cleanly",
        ],
        "Warm classic barbershop glow from the mirror globe bulbs balanced by crisp overhead ceiling light highlighting chrome fixtures and red-blue barber stripes",
        [
            "ui.addSlider('Chair Swivel & Recline', 0, 100, 25, 5, fn) rotating the barber chair base and reclining the hinged leather backrest visibly",
            "ui.addToggle('Mirror & Pole Lights', true, fn) toggling the glowing vanity globe bulbs and illuminated barber pole core",
            "ui.addSlider('Pole Spin Speed', 0, 10, 4, 1, fn) adjusting barber pole rotation and immediately stepping its helical phase",
        ],
    ),
    _spec(
        "billiards_cue_hall",
        "Billiards & Cue Hall",
        "A rich gentleman's club billiards diorama centered on a green-baize slate pool table with six corner/side pockets, racked colored billiard balls, wall cue rack, and suspended three-shade brass lamp",
        [
            "heavy mahogany billiards table on four turned tapered legs featuring cushioned side rails, six dark recessed pocket openings, and vibrant emerald felt bed",
            "triangular wooden rack enclosing fifteen tightly packed colored billiard balls plus white cue ball positioned cleanly along the table centerline",
            "wall-mounted mahogany cue rack holding four vertical tapered billiard cues and chalk cube shelf",
            "suspended horizontal brass rod carrying three conical green-glass billiard shades hovering over the table centerline",
        ],
        [
            "All four pool table legs rest flush on the y=0 hardwood hall floor with the rear cue-rack wall standing cleanly behind the table",
            "All sixteen billiard balls sit tangent to the emerald felt plane (radius cleanly above felt surface) packed tightly without interpenetrating each other or the side rails",
            "All four tapered cues rest upright in the wall rack slots flush against the rear wall without clipping the rack frame",
            "Suspended three-shade billiard lamp aligns symmetrically above the table centerline and is tagged with userData.floating = true",
        ],
        "Dramatic moody parlor lighting where three focused downward pool-table spotlights bathe the emerald felt and glossy billiard balls against dark timber shadows",
        [
            "ui.addButton('Break Rack Formation', fn) scattering the racked billiard balls cleanly across valid non-overlapping felt coordinates or re-racking them neatly",
            "ui.addToggle('Three-Shade Lamp', true, fn) toggling the warm downward billiard spotlights and glowing green glass shades",
            "ui.addSlider('Cue Aim Angle', -35, 35, 0, 5, fn) pivoting a resting playing cue stick positioned behind the white cue ball",
        ],
    ),
    _spec(
        "letterpress_printmaking_loft",
        "Letterpress Printmaking Loft",
        "An industrial artisan printmaking workshop centered on a heavy cast-iron flatbed cylinder proofing press, angled wood type-case cabinet, marble inking slab table, and overhead drying lines hung with freshly printed posters",
        [
            "heavy dark cast-iron flatbed proofing press on braced side frames with metal ink bed, geared rolling impression cylinder carriage, and spoked hand crank wheel",
            "sloped oak compositor type-case cabinet divided into grid compartments holding metallic lead type blocks",
            "side wooden worktable holding a smooth marble inking slab, cylindrical rubber brayer roller, and colored ink tins",
            "overhead horizontal steel drying rack rods hanging four freshly printed geometric graphic poster sheets",
        ],
        [
            "Proofing press frames, angled type-case cabinet, and inking slab table sit solidly on the y=0 loft floor with clean operator aisles between all three stations",
            "Rolling impression cylinder rides flush atop the twin press bed rails with its spoked hand crank mounted coaxially on the outer carriage face",
            "Marble slab, brayer roller, and ink tins sit flat on the side worktable without clipping each other",
            "Overhead poster drying rods and suspended paper sheets are positioned cleanly above operator height and tagged with userData.floating = true",
        ],
        "Crisp industrial north-loft daylight combined with a warm enamel pendant lamp focused onto the iron press bed and freshly inked sheets",
        [
            "ui.addSlider('Cylinder Carriage', -0.9, 0.9, -0.3, 0.05, fn) rolling the geared impression cylinder carriage back and forth along the press bed rails while spinning its handwheel",
            "ui.addButton('Swap Ink Color', fn) changing the ink slab tint, brayer roller finish, and freshly printed poster accents between vermilion, Prussian blue, and ochre",
            "ui.addToggle('Work Pendant Lamp', true, fn) toggling focused overhead task lighting onto the press bed",
        ],
    ),
    _spec(
        "laser_interferometer_plate",
        "Laser Interferometer Optical Plate",
        "A precision photonics cleanroom setup built on a vibration-isolated perforated steel optical breadboard table mounting a laser emitter, angled beam splitter, twin steering mirrors, and glowing detector target screen",
        [
            "thick brushed-steel perforated optical breadboard table supported by four cylindrical pneumatic isolation legs on floor pads",
            "anodized aluminum laser head mount emitting a vivid glowing coherent laser beam ray across the table",
            "45-degree cube beam-splitter mount splitting the beam into two perpendicular paths reflecting off twin precision post-mounted steering mirrors",
            "grid-marked optical detector target screen displaying a glowing interference bullseye spot",
        ],
        [
            "All four pneumatic isolation legs rest firmly on the y=0 cleanroom floor supporting the steel optical table strictly level",
            "Laser emitter, beam-splitter pedestal, both steering mirror mounts, and detector screen stand flush on the breadboard top surface with zero vertical gap",
            "Primary, reflected, and split laser beam cylinders align exactly center-to-center through the emitter aperture, beam-splitter center, mirror faces, and target screen",
            "Optical mounts maintain clear non-clipping spacing across the grid tabletop",
        ],
        "Darkened cleanroom laboratory atmosphere with cool subtle overhead ceiling light letting the glowing emerald/crimson coherent laser paths and target spot pop crisply",
        [
            "ui.addSlider('Mirror 2 Micro-Tilt', -15, 15, 0, 1, fn) tilting the secondary steering mirror mount and deflecting its reflected laser ray and target spot position in real time",
            "ui.addButton('Switch Wavelength', fn) cycling the laser beam and interference target glow between 532nm green, 635nm red, and 450nm cyan",
            "ui.addToggle('Cleanroom Work Lights', false, fn) toggling bright overhead cleanroom ceiling inspection lighting",
        ],
    ),
    _spec(
        "grand_piano_chamber_salon",
        "Grand Piano Chamber Salon",
        "An intimate parquet-floored chamber recital salon showcasing a glossy ebony baby grand piano with hinged propped lid, ivory-and-ebony keyboard, tufted duet bench, brass music stand, and arched acoustic wall panels",
        [
            "curved glossy-black grand piano case supported on three tapered caster legs with three-pedal lyre assembly centered underneath",
            "exposed 88-style black-and-white geometric keyboard bed, hinged top lid propped cleanly by an angled brass prop stick, and gleaming golden interior harp frame",
            "tufted leather-topped ebony duet bench positioned parallel to the keyboard front",
            "curved oak-and-fabric acoustic wall backdrop panels flanked by a slender brass music stand holding open sheet music",
        ],
        [
            "All three piano caster legs, the central pedal lyre feet, duet bench legs, music stand tripod, and backdrop acoustic wall rest flush on the y=0 herringbone parquet floor",
            "Hinged piano lid pivots cleanly along the left spine edge with the angled brass prop stick touching both the inner rim socket and underside of the lid with zero gap",
            "Pedal lyre braces attach vertically underneath the piano belly clear of the duet bench legs",
            "Duet bench centers squarely in front of the keyboard with comfortable playing distance and zero clipping",
        ],
        "Warm concert-salon spotlight illuminating the glossy lacquered piano lid and golden internal harp frame against rich warm acoustic wood walls",
        [
            "ui.addSlider('Piano Lid Angle', 0, 42, 32, 2, fn) opening or closing the hinged grand piano lid and adjusting the brass prop stick angle seamlessly",
            "ui.addToggle('Recital Spotlight', true, fn) switching between bright daylight rehearsal mode and dramatic warm stage spotlighting",
            "ui.addButton('Cycle Piano Finish', fn) toggling the lacquered cabinet finish between classic ebony, warm mahogany, and pearl ivory",
        ],
    ),
]


# ===========================================================================
# DOMAIN 3: MACHINES (23 train, 2 val, 5 test = 30)
# ===========================================================================
MACHINES_SPECS: list[dict[str, Any]] = [
    # --- Train (23) ---
    _spec(
        "dutch_grist_windmill",
        "Dutch Grist Windmill",
        "A traditional octagonal timber-shingled smock windmill on a masonry base with rotatable gallery cap, four lattice canvas sails, and wooden tailpole",
        [
            "stepped stone circular base supporting a tapered octagonal timber windmill body and wraparound wooden balcony deck",
            "dome-shaped rotatable cap housing an inclined main windshaft and rear diagonal bracing tailpole",
            "four symmetrical cross-mounted lattice timber sails dressed with furled/unfurled cream canvas panels",
            "ground-level stone millstones leaning cleanly beside the arched timber entrance door",
        ],
        [
            "Stone base foundation and leaning spare millstone rest firmly on y=0 with the octagonal smock tower seated cleanly on top",
            "Four sails mount symmetrically at 90-degree intervals on the protruding windshaft hub with sufficient ground clearance above the balcony deck at bottom stroke",
            "Rear tailpole extends cleanly down from the rotatable cap without clipping the gallery railing",
        ],
        "Breezy golden-hour polder daylight with crisp long windmill sail shadows sweeping across grassy terrain",
        [
            "ui.addSlider('Sail Rotation', 0, 360, 25, 5, fn) rotating the four windmill sails immediately around the inclined windshaft axis",
            "ui.addSlider('Cap Yaw', -60, 60, 0, 5, fn) yawing the rotatable mill cap, sails, and rear tailpole together into the wind",
        ],
    ),
    _spec(
        "meshing_gear_clockwork",
        "Meshing Brass Gear Clockwork",
        "An exposed skeletonized horological clockwork mechanism mounted between twin brass skeleton plates showcasing three interlocking spur gears and a swinging pendulum",
        [
            "beveled walnut base plinth supporting twin vertical pierced-brass skeleton frame plates linked by four spacer pillars",
            "three coplanar interlocking brass-and-steel toothed spur gears mounted on horizontal steel arbors at exact pitch-circle spacing",
            "long suspended brass pendulum rod carrying a lenticular bob swinging cleanly behind the rear frame plate",
            "top anchor escapement fork engaging the smallest escape wheel teeth",
        ],
        [
            "Walnut plinth rests flat on y=0 with both vertical brass plates seated squarely atop the plinth parallel to each other",
            "All three spur gears lie in the exact same Z plane with center-to-center shaft distances matching the sum of their pitch radii so teeth mesh without overlapping shafts",
            "Pendulum swings smoothly behind the rear plate without clipping the walnut plinth or spacer pillars",
        ],
        "Warm studio macro-photography lighting highlighting brushed brass speculars, blued steel shafts, and polished mahogany reflections",
        [
            "ui.addSlider('Drive Phase', 0, 360, 30, 5, fn) stepping the primary drive gear and counter-rotating all meshing gears at their exact gear ratios",
            "ui.addToggle('Auto Tick Run', true, fn) toggling continuous clockwork gear rotation and pendulum oscillation",
        ],
    ),
    _spec(
        "harbor_portal_gantry",
        "Harbor Portal Jib Crane",
        "An industrial maritime dockside portal crane riding twin steel quay rails with a slewing operator cab, luffing lattice jib boom, and suspended cargo container",
        [
            "concrete dock quay slab fitted with twin parallel steel rail tracks and a colored corrugated shipping container parked alongside",
            "four-legged yellow steel portal arch base straddling the rails with access ladder",
            "slewing upper turret cab with counterweight box and tilted lattice steel jib boom",
            "twin vertical hoist cables dropping from the jib tip sheave to a yellow spreader bar gripping a lifted cargo container",
        ],
        [
            "Quay slab and twin steel rails sit flat on y=0 with all four crane bogie wheels seated accurately on the rail heads",
            "Slewing turret centers cleanly atop the portal ring bearing while the lattice boom pivots smoothly from its front hinge bracket",
            "Hoist cables drop strictly vertically from the boom tip to the spreader bar corners, keeping the suspended container clear of the portal legs",
        ],
        "Crisp maritime harbor morning daylight with bright painted industrial yellow steel contrasting against cool steel-blue sky",
        [
            "ui.addSlider('Turret Slew', -90, 90, 20, 5, fn) slewing the crane cab, jib boom, and hoisted load smoothly around the vertical axis",
            "ui.addSlider('Boom Luff & Hoist', 25, 68, 45, 3, fn) raising or lowering the hinged lattice boom angle and keeping cables vertical",
        ],
    ),
    _spec(
        "six_wheel_mars_rover",
        "Six-Wheel Mars Exploration Rover",
        "A scientific six-wheel planetary exploration rover perched on rust-red Martian regolith with articulated rocker-bogie suspension, camera mast, and deployable solar wing decks",
        [
            "sculpted rust-red Martian regolith terrain pad dotted with scattered basalt rocks",
            "six ribbed aluminum cleated wheels mounted symmetrically on articulated titanium rocker-bogie suspension struts",
            "gold-foil-wrapped rectangular avionics chassis deck with high-gain circular dish antenna",
            "vertical deployable stereo-camera head mast and hinged robotic sample arm mounted at the front",
        ],
        [
            "All six ribbed wheels rest firmly tangent to the y=0 regolith surface in symmetric left-right triplets with struts joining wheel hubs to the chassis body cleanly",
            "Avionics chassis sits cleanly suspended between the rocker pivots with clear ground clearance underneath",
            "Camera mast, dish antenna, and front robotic arm attach securely to the top and front chassis mounts without clipping each other",
        ],
        "Dusty salmon-amber Martian afternoon sunlight casting crisp dark chassis shadows across terracotta terrain with gleaming gold thermal foil",
        [
            "ui.addSlider('Mast Pan', -90, 90, 15, 5, fn) panning the stereo camera head horizontally atop the vertical mast",
            "ui.addSlider('Sample Arm Reach', 0, 100, 40, 5, fn) articulating the front multi-joint robotic sampling arm forward or stowed",
        ],
    ),
    _spec(
        "victorian_beam_steam_engine",
        "Victorian Beam Steam Engine",
        "A 19th-century cast-iron industrial beam steam engine bolted to a brick masonry bed featuring a rocking overhead beam, brass steam cylinder, connecting rod, and giant spoked flywheel",
        [
            "bolted brick-and-stone engine foundation bed with brass floor nameplate",
            "central green cast-iron A-frame pier supporting a massive pivoting overhead cast-iron rocking beam",
            "vertical brass-jacketed steam cylinder on one end with protruding steel piston rod linked to the beam",
            "heavy spoked crimson flywheel with eccentric crank pin driven by a vertical connecting rod on the opposite end",
        ],
        [
            "Engine foundation bed rests flush on y=0 with the cylinder base, central A-frame pier, and flywheel pillow-block bearings bolted solidly atop the bed",
            "Overhead beam pivots symmetrically atop the A-frame bearing so both end clevises align directly over the cylinder axis and crank throw",
            "Spoked flywheel rotates freely inside its recessed floor wheel slot without clipping the pier or connecting rod",
        ],
        "Warm industrial Victorian engine-house lighting with rich polished brass, dark oiled iron, and crimson painted flywheel highlights",
        [
            "ui.addSlider('Crank Angle', 0, 360, 45, 5, fn) advancing the flywheel angle and kinematically rocking the beam and vertical piston stroke in sync",
            "ui.addToggle('Steam Run', true, fn) toggling smooth continuous steam-cycle animation",
        ],
    ),
    _spec(
        "overshot_waterwheel_mill",
        "Overshot Waterwheel Mill",
        "A rustic stone-and-timber sawmill wing driven by a large spoked wooden overshot waterwheel fed from an elevated timber flume trough",
        [
            "stone mill wall corner resting on y=0 beside a recessed rocky millrace water channel",
            "large twin-rimmed timber waterwheel with sixteen angled wooden water buckets mounted on a horizontal iron axle",
            "elevated planked wooden water flume trough on braced timber stilts terminating right above the top wheel buckets",
            "translucent blue pouring water stream sheet cascading from the flume lip onto the wheel crest",
        ],
        [
            "Stone mill wall and flume support stilts stand firmly on y=0 flanking the recessed millrace channel",
            "Waterwheel axle anchors cleanly into a stone wall bearing block while wheel buckets clear both the mill wall and lower channel bed",
            "Elevated flume trough aligns squarely above the top of the waterwheel so the pouring stream drops cleanly into the upper buckets",
        ],
        "Lush forest morning sunlight filtering onto wet dark timber, sparkling water sheets, and mossy masonry",
        [
            "ui.addSlider('Sluice Gate Flow', 0, 100, 75, 5, fn) adjusting sluice gate opening, pouring water stream thickness, and wheel rotation",
            "ui.addSlider('Wheel Phase', 0, 360, 0, 10, fn) manually stepping the overshot waterwheel buckets around its axle",
        ],
    ),
    _spec(
        "tracked_hydraulic_excavator",
        "Hydraulic Tracked Excavator",
        "A rugged yellow-and-charcoal construction excavator featuring twin steel crawler tracks, 360-degree rotating cab house, and three-segment articulated boom, stick, and toothed digging bucket",
        [
            "twin parallel steel crawler track assemblies connected by an H-frame undercarriage with central slew ring",
            "rotating yellow operator cab with tinted glass windshield, black counterweight tail, and exhaust stack",
            "curved main hydraulic boom linked via hydraulic cylinder rods to the dipper stick arm",
            "curved steel digging bucket fitted with four sharp forged teeth at the stick tip",
        ],
        [
            "Both crawler track treads rest completely flat on y=0 in symmetric left-right alignment",
            "Upper cab turret sits flush on the circular slew ring with clear rotational clearance above the tracks",
            "Boom, stick, and toothed bucket connect cleanly pin-to-pin in the central vertical plane without interpenetrating the cab",
        ],
        "Bright construction-site midday sun casting crisp ground shadows beneath the tracks and highlighting metallic chrome hydraulic pistons",
        [
            "ui.addSlider('Turret Swing', -180, 180, 25, 5, fn) rotating the cab and boom assembly cleanly around the slew ring",
            "ui.addSlider('Boom & Bucket Curl', 0, 100, 40, 5, fn) articulating the hydraulic boom, stick, and toothed bucket through a digging arc",
        ],
    ),
    _spec(
        "radial_propeller_teststand",
        "Radial Propeller Engine Test Stand",
        "An aviation museum tubular steel test cradle mounting a seven-cylinder finned radial piston aircraft engine with gleaming three-blade variable-pitch propeller",
        [
            "bolted gray painted tubular-steel tripod test stand with floor anchor plates and brushed control gauge console",
            "central aluminum crankcase drum encircled by seven radially symmetric finned dark-steel cylinders with overhead pushrod tubes",
            "ring exhaust collector manifold tucked cleanly behind the cylinder banks",
            "polished aluminum nose cone spinner carrying three aerodynamically twisted propeller blades with yellow warning tips",
        ],
        [
            "Test stand floor plates and gauge console stand flat on y=0 supporting the engine mounting ring cleanly at chest height",
            "All seven radial cylinders radiate symmetrically at 51.4-degree intervals around the central crankcase axis with zero cylinder-to-cylinder overlap",
            "Propeller hub mounts coaxially on the front driveshaft with all three blades clearing the tubular stand struts completely",
        ],
        "Crisp aviation hangar workshop lighting with cool skylight reflections along machined aluminum fins and chrome pushrods",
        [
            "ui.addSlider('Blade Pitch', 5, 45, 22, 2, fn) twisting all three propeller blades simultaneously around their radial axes",
            "ui.addSlider('Propeller Spin', 0, 360, 15, 10, fn) stepping propeller hub rotation angle immediately",
        ],
    ),
    _spec(
        "automated_package_conveyor",
        "Automated Package Conveyor Line",
        "A smart logistics fulfillment conveyor segment with an elevated slatted roller track, laser barcode scanner portal arch, motorized diverter arm, and cardboard shipping parcels",
        [
            "elevated steel conveyor frame on six leveled support legs with dark segmented belt slats and side guide rails",
            "straddling white-and-blue optical barcode scanner arch casting a thin glowing red laser scan curtain across the belt",
            "pivoting yellow motorized diverter paddle mounted beside an angled side discharge roller chute",
            "four distinct cardboard shipping parcels with tape stripes riding cleanly along the conveyor belt",
        ],
        [
            "All six conveyor support legs and discharge chute legs sit flush on y=0",
            "Scanner arch legs bolt cleanly to the conveyor side channels with clear headroom above the tallest shipping parcel",
            "All four parcels sit squarely atop the belt surface spaced cleanly along the track with zero parcel-to-parcel or rail clipping",
        ],
        "Bright clean industrial warehouse overhead fluorescent lighting accented by the vivid red laser scanner beam and green status beacon",
        [
            "ui.addSlider('Belt Advance', 0, 100, 30, 5, fn) advancing all shipping parcels along the conveyor track immediately",
            "ui.addToggle('Diverter Gate Active', false, fn) swinging the yellow diverter paddle across the belt to route packages toward the side chute",
        ],
    ),
    _spec(
        "counterweight_timber_trebuchet",
        "Counterweight Timber Trebuchet",
        "A medieval siege-engineering heavy oak trebuchet featuring a braced A-frame trestle, pivoted long throwing beam, hinged stone-filled ballast hopper, and wooden projectile trough",
        [
            "heavy squared-oak rectangular skid base with central planked projectile launching trough",
            "twin symmetrical diagonally braced A-frame timber towers joined by a high steel main axle shaft",
            "asymmetric tapered throwing arm pivoted on the main axle with a hanging timber ballast hopper loaded with stones on the short end",
            "sling rope and rounded limestone boulder resting cleanly inside the launch trough",
        ],
        [
            "Timber skid base rests completely flat on y=0 with both A-frame towers anchored symmetrically on the left and right skids",
            "Throwing arm mounts dead-center on the overhead steel axle so the counterweight box swings cleanly between the A-frame towers without hitting struts",
            "Stone boulder seats cleanly inside the base trough aligned with the throwing plane",
        ],
        "Crisp open-field medieval daylight casting strong cross-braced timber shadows across packed earth",
        [
            "ui.addSlider('Arm Cocking Angle', -45, 65, -35, 5, fn) pivoting the throwing beam and keeping the hinged counterweight hopper hanging vertically under gravity",
            "ui.addButton('Fire / Reset', fn) toggling between cocked ready pose and upright launch-release pose immediately",
        ],
    ),
    _spec(
        "six_axis_factory_arm",
        "Six-Axis Articulated Factory Arm",
        "An orange-and-black industrial six-axis robotic welding/assembly manipulator bolted to a floor pedestal beside a metallic pallet table holding precision workpiece blocks",
        [
            "bolted heavy circular floor pedestal with yellow safety stripe perimeter mat",
            "articulated six-axis orange robotic arm composed of waist turret, shoulder clevis, lower arm, elbow housing, forearm wrist, and parallel two-finger gripper",
            "adjacent slotted steel assembly table holding three machined aluminum workpiece blocks",
            "standing safety status stack light column with glowing green/amber/red lenses",
        ],
        [
            "Robot floor pedestal, safety mat, assembly table legs, and status tower rest solidly on y=0 with clear non-clipping operating clearance",
            "Every articulated robot arm link joins concentrically at its numbered rotary joint cylinder with zero disconnected segments",
            "All three workpiece blocks rest flat on the assembly table surface ready for gripper approach",
        ],
        "Clean high-tech robotics lab lighting with bright glossy orange industrial enamel highlights and subtle floor reflections",
        [
            "ui.addSlider('Waist & Shoulder', -90, 90, 20, 5, fn) rotating the robot waist turret and pitching the lower shoulder arm visibly",
            "ui.addSlider('Elbow & Gripper', 0, 100, 45, 5, fn) flexing the elbow joint and opening or closing the twin parallel gripper fingers",
        ],
    ),
    _spec(
        "three_axis_cnc_router",
        "Three-Axis CNC Gantry Router",
        "A desktop-to-industrial aluminum-extrusion three-axis CNC gantry milling machine with T-slot bed, traveling bridge gantry, vertical spindle head, and clamped timber relief workpiece",
        [
            "extruded aluminum T-slot machine bed resting on four heavy rubber leveling feet with twin linear X-axis guide rails",
            "traveling aluminum portal gantry bridge carrying dual horizontal Y-axis linear rods and stepper motor blocks",
            "sliding Z-axis carriage mounting a cylindrical brushed-steel router spindle and pointed carbide endmill bit",
            "wooden workpiece board secured to the T-slot bed by four corner hold-down clamps",
        ],
        [
            "Machine leveling feet sit flush on y=0 with the T-slot bed strictly horizontal",
            "Traveling gantry side plates ride cleanly on both outer X-axis rails while the Z-carriage rides flush along the gantry beam",
            "Timber workpiece sits flat on the bed held by four clamps positioned outside the spindle cutting zone",
        ],
        "Crisp bright workshop LED bench lighting showcasing anodized silver aluminum extrusions, dark stepper housings, and machined wood texture",
        [
            "ui.addSlider('Gantry X Travel', -1.2, 1.2, 0.0, 0.1, fn) sliding the bridge gantry cleanly forward or backward along the bed rails",
            "ui.addSlider('Spindle Y & Z', -0.8, 0.8, 0.2, 0.1, fn) translating the Z-carriage across the gantry and adjusting tool plunge height",
        ],
    ),
    _spec(
        "vintage_steam_locomotive",
        "Vintage Steam Locomotive Engine",
        "A classic 19th-century dark-green and brass steam locomotive sitting on a timber-sleeper ballasted rail track segment with flanged coupled drive wheels and flared smokestack",
        [
            "gravel rail ballast bed with wooden crossties and twin parallel steel I-profile rails",
            "horizontal riveted cylindrical boiler barrel with brass steam dome, sand dome, flared smokestack, and front brass headlamp",
            "six flanged iron wheels (four large coupled drivers + two front pilot wheels) linked by horizontal steel coupling rods",
            "enclosed rear engineer cab with arched side windows, red cowcatcher grill, and roof brass bell",
        ],
        [
            "Ballast bed sits on y=0 with all wooden sleepers and parallel steel rails seated cleanly flush",
            "All six flanged wheel treads make exact tangent contact with the top of the left and right steel rails in strict lateral symmetry",
            "Boiler barrel, domes, smokestack, cowcatcher, and rear cab join seamlessly along the locomotive chassis frame with zero floating parts",
        ],
        "Golden-hour station yard sunlight gleaming off polished brass domes and dark emerald locomotive lacquer",
        [
            "ui.addSlider('Wheel & Rod Drive', 0, 360, 20, 10, fn) rolling the coupled wheels and reciprocating the horizontal side connecting rods visibly",
            "ui.addToggle('Brass Headlamp', true, fn) illuminating the warm front locomotive spotlight cone and firebox cab glow",
        ],
    ),
    _spec(
        "dual_axis_solar_tracker",
        "Dual-Axis Solar Tracker Array",
        "A desert clean-energy dual-axis tracking solar array mounted on a reinforced concrete pedestal with azimuth-elevation gimbal yoke and sleek grid-lined photovoltaic mirror wings",
        [
            "hexagonal reinforced concrete foundation pad with bolted dark-steel cylindrical mast pedestal",
            "motorized azimuth slewing ring and U-shaped elevation yoke fork with linear hydraulic actuator rod",
            "framed 4x3 grid of deep-blue silicon photovoltaic panels separated by bright aluminum cell mullions",
            "weatherproof gray electrical inverter cabinet and conduit cable pipe anchored beside the concrete pad",
        ],
        [
            "Concrete foundation pad and flanking inverter cabinet sit solidly on y=0 connected by a ground-hugging conduit pipe",
            "Elevation yoke mounts cleanly on top of the cylindrical mast while the solar panel frame pivots smoothly on horizontal trunnions clearing the mast",
            "All photovoltaic panel tiles sit coplanar inside the rigid aluminum structural grid",
        ],
        "Brilliant clear desert noon sunlight producing vivid royal-blue specular glints across the angled solar array and crisp shadows below",
        [
            "ui.addSlider('Tracker Azimuth', -120, 120, 25, 5, fn) rotating the upper gimbal yoke and solar array around the vertical mast",
            "ui.addSlider('Panel Tilt', 10, 75, 35, 3, fn) pitching the solar panel array elevation to track sun angle visibly",
        ],
    ),
    _spec(
        "mobile_scissor_lift",
        "Mobile Scissor Lift Platform",
        "An industrial orange-and-gray mobile hydraulic scissor lift featuring a heavy wheeled chassis, dual symmetric X-pantograph crossed steel linkage stages, and a guardrailed work deck",
        [
            "compact heavy steel wheeled base chassis with four solid rubber caster tires and side battery boxes",
            "two-stage dual-sided crossed X-pantograph steel scissor arms joined by central pivot pins and hydraulic lift ram",
            "diamond-plate elevated work platform enclosed by tubular yellow safety guardrails and hinged entry gate",
            "mounted joystick control box and red tool toolbox resting inside the elevated deck",
        ],
        [
            "All four rubber tires rest squarely on y=0 with the chassis body clearing the ground cleanly",
            "Scissor pantograph arms connect symmetrically on left and right sides from base guide tracks to platform underside tracks with aligned central pivot pins",
            "Elevated work deck stays strictly horizontal at all extension heights with guardrails and toolbox anchored cleanly atop the deck",
        ],
        "Bright crisp factory warehouse lighting revealing painted steel scissor linkages and clean shadows beneath the elevated deck",
        [
            "ui.addSlider('Lift Extension', 0, 100, 55, 5, fn) kinematically scissoring the crossed pantograph arms to raise or lower the horizontal platform deck smoothly",
            "ui.addToggle('Safety Strobe', true, fn) activating the glowing amber beacon warning light mounted on the base chassis",
        ],
    ),
    _spec(
        "tilting_drum_cement_mixer",
        "Tilting Drum Cement Mixer",
        "A rugged jobsite tilting-drum concrete mixer mounted on a tubular steel A-frame with twin pneumatic tires, ribbed rotating steel drum, ring gear, and spoked manual tilt wheel",
        [
            "tubular charcoal-steel A-frame chassis resting on twin rubber tires and front stabilizer support leg",
            "ribbed orange bi-conical steel mixing drum encircled by a toothed cast-iron ring gear",
            "pivoting steel yoke cradle supporting the drum axle with side enclosed motor housing",
            "spoked manual tilt handwheel mounted on the yoke shaft beside a small wheelbarrow positioned under the chute",
        ],
        [
            "Both rubber wheels, front stabilizer foot, and adjacent wheelbarrow sit flush on y=0 with zero clipping",
            "Bi-conical drum centers inside the pivoting U-yoke cradle so tilting pitches the drum mouth cleanly toward the wheelbarrow",
            "Ring gear wraps concentrically around the drum waist with internal mixing paddles visible through the open mouth",
        ],
        "Clear daylight outdoor jobsite lighting with high-visibility safety orange enamel and rugged metallic accents",
        [
            "ui.addSlider('Drum Tilt Angle', -35, 45, 18, 3, fn) tilting the drum yoke cradle from upright mixing angle to downward pour angle",
            "ui.addSlider('Drum Spin', 0, 360, 0, 15, fn) rotating the ribbed cement drum around its tilted local axis",
        ],
    ),
    _spec(
        "offshore_wind_turbine",
        "Offshore Horizontal Wind Turbine",
        "A sleek modern offshore wind turbine rising from a safety-yellow monopile transition piece above dark ocean waves, topped by a streamlined nacelle and three tapered rotor blades",
        [
            "dark translucent offshore ocean surface around a safety-yellow cylindrical monopile foundation with boat-landing fender rails and access platform",
            "tall smoothly tapered white tubular steel tower rising from the yellow transition flange",
            "streamlined rectangular-rounded nacelle housing with top aviation warning light and anemometer mast",
            "three long tapered white aerodynamic rotor blades with red warning tips radiating at 120 degrees from a conical nose spinner",
        ],
        [
            "Monopile base anchors cleanly into the y=0 seafloor rising above the water plane with the yellow platform collar flush",
            "Tapered white tower stacks concentrically atop the transition collar and joins cleanly into the nacelle yaw bearing",
            "All three rotor blades attach symmetrically at 120-degree intervals around the front hub with generous clearance from the tower shaft",
        ],
        "Crisp bright North Sea coastal sunlight with dramatic white tower brilliance against deep slate-teal water and blue sky",
        [
            "ui.addSlider('Rotor Angle', 0, 360, 20, 10, fn) rotating the three-blade hub assembly around the nacelle shaft immediately",
            "ui.addSlider('Nacelle Yaw', -90, 90, 0, 5, fn) yawing the nacelle and rotor assembly atop the tower into changing wind direction",
        ],
    ),
    _spec(
        "mountain_cableway_pylon",
        "Mountain Cableway Pylon & Cabin",
        "An alpine aerial tramway steel lattice support pylon bolted to a stepped rocky ridge carrying dual haul cables and a vibrant red glass-walled gondola cabin",
        [
            "sloped rocky mountain ridge base supporting twin reinforced concrete anchor piers",
            "tapered four-post diagonal-braced steel lattice pylon crowned by a wide T-crossbar girder",
            "twin symmetrical batteries of grooved sheave guide wheels mounted on both crossbar ends carrying taut sloping steel cables",
            "suspended red-and-silver panoramic gondola cabin hanging vertically from an articulated hanger arm on the active cable",
        ],
        [
            "Rocky ridge base and concrete piers sit firmly on y=0 with all four lattice tower corner legs bolted flush onto the piers",
            "Crossbar girder and sheave wheel batteries sit symmetrically atop the lattice pylon head",
            "Gondola cabin hangs cleanly below the steel haul cable clear of the pylon tower, with suspended cables/cabin tagged userData.floating = true if separate top-level groups",
        ],
        "Crisp bright Alpine mountain sunshine with sharp dark lattice shadows cast over white-dusted slate rock",
        [
            "ui.addSlider('Cabin Travel', -1.8, 1.8, 0.3, 0.1, fn) gliding the suspended red gondola cabin smoothly along the sloping steel haul cable",
            "ui.addToggle('Cabin Interior Light', true, fn) lighting warm cabin interior illumination and pylon warning beacons",
        ],
    ),
    _spec(
        "equatorial_refractor_telescope",
        "Equatorial Refractor Telescope Rig",
        "A classic brass-and-enamel observatory refractor telescope mounted on a heavy cast-iron equatorial pier with tilted polar axis, twin brass counterweights, and parallel finder scope",
        [
            "stepped octagonal observatory floor platform carrying a fluted cast-iron central pier column",
            "tilted equatorial German mount housing with graduated brass setting circles and declination shaft",
            "long tapered ivory-and-brass main refractor optical tube with dew shield, glass objective lens, eyepiece focuser, and parallel miniature finder scope",
            "opposite counterweight steel rod carrying two sliding brushed-brass cylindrical counterweight discs",
        ],
        [
            "Octagonal floor plinth and cast-iron pier stand solidly on y=0 centered in the scene",
            "Tilted polar head attaches squarely atop the pier with the optical tube and counterweight bar balanced on opposite ends of the declination shaft",
            "Parallel finder scope mounts via twin offset rings strictly parallel to the main optical tube without clipping",
        ],
        "Atmospheric twilight observatory dome ambiance with soft cool moonlit rim light and warm amber brass highlights",
        [
            "ui.addSlider('Right Ascension', -75, 75, 20, 5, fn) rotating the telescope and counterweights around the tilted polar axis",
            "ui.addSlider('Declination Pitch', -45, 55, 25, 5, fn) pitching the optical tube smoothly toward different sky elevations",
        ],
    ),
    _spec(
        "portal_carwash_brush_arch",
        "Portal Car-Wash Brush Arch",
        "An automated rollover car-wash gantry arch riding twin wet concrete floor rails, equipped with one horizontal top cylindrical bristle brush, twin vertical side brushes, and a stylized parked hatchback",
        [
            "ribbed wet-look concrete wash bay slab inlaid with twin parallel steel guide rails and floor drainage grates",
            "inverted-U red-and-silver gantry wash arch with glowing overhead status LED bar",
            "three fluffy segmented blue-and-yellow cylindrical bristle brush rollers (one overhead horizontal + two vertical side rollers)",
            "stylized low-poly metallic hatchback car parked cleanly centered between the guide rails",
        ],
        [
            "Concrete wash slab sits flat at y=0 with all four car wheels grounded cleanly on the slab centered between the twin steel rails",
            "Portal wash arch rides flush on both outer guide rails with generous clearance around the car body",
            "Horizontal top roller sits cleanly above the car roof while left and right vertical rollers flank the car doors symmetrically without clipping the body",
        ],
        "Bright glossy commercial wash-bay illumination with cool specular floor reflections and glowing cyan-green gantry LED strips",
        [
            "ui.addSlider('Gantry Wash Pass', -2.0, 2.0, 0.2, 0.1, fn) rolling the entire portal brush arch smoothly along the rails over the parked car",
            "ui.addToggle('Wash Cycle LEDs', true, fn) switching the arch status strip between active cyan-green wash glow and standby amber while spinning brushes",
        ],
    ),
    _spec(
        "mine_headframe_hoist",
        "Mine Shaft Headframe & Hoist",
        "A historic steel-truss colliery shaft headframe rising over a timber-collared mine pit with twin grooved apex sheave wheels and an adjacent cable winding drum house",
        [
            "concrete mine shaft collar framing a dark recessed vertical shaft pit surrounded by safety fencing",
            "tall angled four-leg steel lattice headframe with rear inclined backstay struts anchored to concrete thrust blocks",
            "twin parallel spoked red-steel grooved sheave wheels mounted high in the headframe crown",
            "adjacent corrugated hoist engine house containing a ribbed steel cable winding drum with taut angled cables running up to the sheave wheels",
        ],
        [
            "Shaft collar, headframe front legs, backstay thrust blocks, and hoist house sit firmly on y=0 with no overlapping foundations",
            "Twin grooved sheave wheels align coplanar with the hoist drum so angled steel cables run cleanly tangent from drum to sheave rims and straight down the shaft",
            "Vertical hoist cage frame sits cleanly centered inside the shaft guide rails",
        ],
        "Dramatic overcast industrial dusk with warm amber floodlights illuminating the rusted-red lattice steelwork and dark shaft pit",
        [
            "ui.addSlider('Cage Hoist Depth', 0, 100, 65, 5, fn) raising or lowering the steel mine elevator cage vertically in the shaft while turning both sheave wheels",
            "ui.addToggle('Headframe Floodlights', true, fn) toggling warm industrial work lamps around the shaft collar and crown",
        ],
    ),
    _spec(
        "drop_forging_hammer",
        "Industrial Drop Forging Hammer",
        "A heavy industrial steam-driven drop forging hammer featuring a massive tapered cast-iron anvil block, twin guide columns, sliding steel ram head, and glowing red-hot forged billet",
        [
            "reinforced timber-and-concrete shock foundation pad supporting a massive dark cast-iron anvil base and lower forging die",
            "twin heavy arched vertical steel guide columns bridged by a top hydraulic-steam drive cylinder housing",
            "guided vertical steel sliding ram block fitted with upper forging die riding cleanly between the column ways",
            "glowing incandescent orange-red steel ingot billet resting centered on the lower anvil die beside a steel tongs rack",
        ],
        [
            "Foundation pad, anvil block, twin side columns, and flanking tongs rack stand solidly on y=0",
            "Sliding ram block aligns squarely between the two vertical guide columns directly above the lower die with zero clipping",
            "Glowing steel billet sits flat atop the lower anvil face centered directly under the upper die strike zone",
        ],
        "Atmospheric dark foundry lighting dominated by intense orange-amber incandescence radiating from the hot steel billet and cool blue overhead skylights",
        [
            "ui.addSlider('Ram Drop Stroke', 0, 100, 35, 5, fn) sliding the heavy upper forging ram vertically along the guide columns toward the glowing billet",
            "ui.addSlider('Billet Heat', 0, 100, 85, 5, fn) modulating the forged ingot temperature glow from dull cherry red to bright incandescent orange",
        ],
    ),
    _spec(
        "airport_radar_pedestal",
        "Rotating Airport Radar Pedestal",
        "An air-traffic control primary surveillance radar site featuring a beveled concrete equipment bunker, motorized turret pedestal, and curved slatted parabolic reflector dish",
        [
            "octagonal white-painted reinforced concrete equipment bunker with recessed armored steel access door and perimeter steel safety rail",
            "motorized cylindrical azimuth turret pedestal bolted centrally onto the bunker roof deck",
            "curved wide slatted-orange-and-white parabolic radar reflector dish mounted on a truss backing frame",
            "forward tripod feed-horn emitter mast projecting out to the parabolic focal point plus secondary rectangular IFF bar above",
        ],
        [
            "Concrete bunker rests flat on y=0 with the azimuth turret centered cleanly on top of the bunker roof deck",
            "Parabolic dish mounts firmly on the turret yoke with its feed-horn tripod anchored cleanly to the dish frame without clipping the bunker rails",
            "Safety railing posts align symmetrically around the bunker roof edge clear of the rotating radar sweep",
        ],
        "Crisp bright airfield afternoon daylight with vibrant aviation-orange and matte-white high-contrast stripes and clear blue sky",
        [
            "ui.addSlider('Radar Azimuth', 0, 360, 35, 10, fn) rotating the entire parabolic dish and feed horn smoothly around the turret axis",
            "ui.addToggle('Aviation Strobe', true, fn) toggling twin red aviation obstruction beacons flanking the radar deck",
        ],
    ),
    # --- Val (2) ---
    _spec(
        "oilfield_nodding_pumpjack",
        "Reciprocating Oilfield Pumpjack",
        "A classic steel horsehead nodding pumpjack standing on a gravel wellpad with a trussed Samson post, pivoting walking beam, rotary crank counterweights, and vertical polished wellhead rod",
        [
            "compacted gravel wellpad concrete skid supporting a heavy welded steel A-frame Samson post and rear gear-reducer motor box",
            "pivoting I-beam walking beam topped at the front by a curved sector-shaped steel horsehead",
            "twin rotating crank arms weighted with heavy cast-iron fan counterweights linked by pitman rods to the rear beam tail",
            "vertical polished steel wellhead sucker rod and painted Christmas-tree valve manifold directly beneath the horsehead arc",
        ],
        [
            "Concrete skid, wellhead valve manifold, and motor housing rest flush on y=0",
            "Walking beam pivots cleanly atop the Samson post apex while pitman rods link crank pins to the beam tail and the vertical sucker rod hangs tangent to the curved horsehead face",
            "Counterweight cranks clear the concrete pad throughout their full 360-degree rotation",
        ],
        "Dramatic golden prairie sunset backlighting the steel silhouette of the nodding pumpjack with long dark shadows",
        [
            "ui.addSlider('Crank Phase', 0, 360, 40, 10, fn) rotating the counterweight cranks and kinematically pitching the horsehead beam and vertical sucker rod",
            "ui.addToggle('Auto Pump Cycle', true, fn) toggling smooth continuous nodding motion",
        ],
    ),
    _spec(
        "counterbalance_forklift_mast",
        "Counterbalance Forklift Mast Rig",
        "An industrial warehouse counterbalance forklift truck with a rounded rear counterweight body, overhead roll-cage guard, twin-channel tilting mast, and loaded wooden shipping pallet",
        [
            "compact yellow-and-black four-wheel counterbalance chassis with rear rounded counterweight block and operator seat under a four-post overhead safety cage",
            "front twin-channel vertical steel mast frame hinged at its base with hydraulic tilt cylinders",
            "elevating steel fork carriage with dual tapered L-shaped forks and protective load backrest grid",
            "slatted wooden shipping pallet stacked neatly with three strapped cardboard cargo cartons",
        ],
        [
            "All four thick industrial rubber tires rest squarely on y=0 in clean left-right symmetry",
            "Twin mast channels attach cleanly to the front drive axle brackets while the elevating carriage slides smoothly inside the mast rails",
            "Wooden pallet rests squarely atop both horizontal fork tines with the three cargo cartons seated flush on the pallet without clipping the backrest",
        ],
        "Bright clean warehouse daylight highlighting safety-yellow chassis paint, dark steel mast channels, and crisp rubber tire contact shadows",
        [
            "ui.addSlider('Fork Lift Height', 0.0, 2.2, 0.7, 0.1, fn) elevating the fork carriage, pallet, and cargo cartons smoothly up the mast rails",
            "ui.addSlider('Mast Tilt', -10, 12, 0, 2, fn) tilting the hinged mast frame and raised load backward or forward cleanly",
        ],
    ),
    # --- Test (5 — STRICT ZERO OVERLAP WITH TRAIN/VAL!) ---
    _spec(
        "twin_leaf_bascule_span",
        "Twin-Leaf Bascule Canal Span",
        "A double-leaf rolling mechanical bascule canal drawspan featuring twin masonry channel piers, opposing hinged steel truss deck leaves meeting flush at mid-channel, rear concrete ballast boxes, geared quadrant sectors, and striped traffic barrier arms",
        [
            "twin symmetrical ashlar stone canal piers resting on y=0 flanking a dark reflective shipping channel",
            "two opposing hinged steel Pratt-truss deck leaves with asphalt roadway lanes and side pedestrian railings meeting cleanly at channel center",
            "pair of heavy rear concrete counterweight blocks and curved toothed gear quadrant racks tucked behind each pier trunnion",
            "two red-and-white striped mechanical traffic barrier gates with glowing warning signal beacons mounted on the approach decks",
        ],
        [
            "Both masonry piers and approach roadway abutments sit solidly on y=0 in strict bilateral symmetry across the central shipping channel",
            "At 0-degree closed angle, both hinged steel truss leaves align strictly horizontal and meet flush at x=0 with zero vertical step or overlap",
            "As leaves pivot upward around their pier trunnions, the attached rear counterweight blocks swing cleanly downward into recessed pier pits without clipping masonry walls",
            "Both traffic barrier gates mount cleanly on the approach curbs and pivot horizontally across the road when the span opens",
        ],
        "Crisp maritime twilight daylight with steel-blue water reflections, warm sodium roadway lamps on both piers, and vivid crimson warning beacons",
        [
            "ui.addSlider('Span Lift Angle', 0, 72, 24, 3, fn) synchronously pivoting both opposing truss leaves upward while lowering rear counterweights and closing traffic barriers",
            "ui.addToggle('Channel Night Beacons', true, fn) toggling red/green marine navigation lights and pier streetlights",
            "ui.addButton('Close / Open Span', fn) snapping between locked horizontal roadway state and full vertical marine clearance state",
        ],
    ),
    _spec(
        "cutaway_camshaft_valvetrain",
        "Cutaway Camshaft & Valve Train",
        "An educational mechanical cutaway four-cylinder overhead camshaft and poppet valve-train demonstrator mounted on a machined aluminum cradle stand with four phased cam lobes, reciprocating springs, and toothed timing pulley",
        [
            "machined cast-aluminum cutaway engine head cradle bolted to a dark anodized steel display plinth",
            "horizontal polished steel camshaft supported by five bearing saddles carrying four egg-shaped eccentric cam lobes phased at 90-degree firing intervals",
            "four vertical steel poppet valves guided inside bronze sleeves with helical coil springs and pivoted aluminum rocker arms contacting each cam lobe",
            "front toothed aluminum timing belt pulley with engraved degree index markings and rear flywheel dial",
        ],
        [
            "Display plinth and machined aluminum cradle rest solidly on y=0 with all five camshaft bearing journals collinear along the X axis",
            "Each of the four cam lobes aligns directly above its corresponding rocker-arm roller follower and vertical valve stem with exact 90-degree phase offsets",
            "Valve coil springs wrap concentrically around each vertical valve stem between the head seat and upper retainer cap without clipping neighboring valves",
            "Timing pulley mounts coaxially on the front camshaft snout with clear clearance from the display plinth",
        ],
        "Clean technical engineering studio lighting showcasing contrasting brushed aluminum, gleaming chrome steel shafts, bronze valve guides, and subtle blue steel springs",
        [
            "ui.addSlider('Camshaft Crank Angle', 0, 360, 45, 5, fn) rotating the camshaft, timing pulley, and kinematically depressing each phased poppet valve and compressing its spring in real time",
            "ui.addToggle('Auto Firing Cycle', true, fn) toggling smooth continuous four-stroke valve actuation",
            "ui.addToggle('Translucent Head Block', false, fn) making the cutaway aluminum cradle semi-transparent to reveal valve stems and ports clearly",
        ],
    ),
    _spec(
        "aerial_firetruck_boom",
        "Aerial Firetruck Turntable Boom",
        "A detailed crimson six-wheel fire rescue aerial truck deployed on a paved apron with four extended hydraulic outrigger stabilizer jacks, rotating turntable pedestal, and three-stage telescoping steel truss ladder ending in a rescue basket",
        [
            "crimson-and-chrome six-wheel fire apparatus chassis with panoramic crew cab, ribbed side equipment lockers, and roof emergency lightbar",
            "four telescoping horizontal-and-vertical hydraulic outrigger stabilizer beams with wide yellow steel footpads planted firmly on y=0",
            "rear rotating circular turntable pedestal with twin hydraulic elevation cylinders",
            "three-stage nested silver-steel telescoping truss ladder boom terminating in a guardrailed rescue platform basket with water monitor nozzle",
        ],
        [
            "All six rubber tires and all four deployed outrigger footpads rest solidly flush on the y=0 asphalt apron in strict left-right symmetry",
            "Turntable pedestal centers squarely over the rear deck frame with clear rotational clearance above the equipment lockers",
            "Nested ladder stages telescope coaxially without lateral offset or clipping, and the tip rescue basket automatically remains strictly level horizontally at every boom elevation angle",
        ],
        "Crisp bright emergency-response dusk lighting highlighting glossy fire-engine crimson paint, brushed diamond-plate aluminum, and flashing red-blue roof lightbar glow",
        [
            "ui.addSlider('Boom Elevation', 5, 72, 34, 3, fn) pitching the multi-stage truss ladder upward while auto-leveling the tip rescue basket horizontally",
            "ui.addSlider('Ladder Extension', 0, 100, 55, 5, fn) telescoping the inner two nested ladder stages smoothly outward along the boom axis",
            "ui.addSlider('Turret Slew', -120, 120, 20, 5, fn) rotating the turntable and extended ladder smoothly around the rear pedestal",
        ],
    ),
    _spec(
        "celestial_armillary_orrery",
        "Celestial Mechanical Orrery",
        "An ornate geared museum-grade brass planetary orrery mounted on a stepped turned mahogany pedestal, featuring concentric engraved drive sleeves, horizontal radial arms, a glowing central solar orb, and four orbiting planets including a ringed gas giant and lunar satellite",
        [
            "turned stepped dark-mahogany circular plinth ringed by an engraved zodiac brass bezel plate resting solidly on y=0",
            "central vertical concentric tiered brass drive column topped by an illuminated frosted-glass and brass Sun sphere",
            "exposed interlocking brass base spur gears visible around the lower central drive hub",
            "four stepped cantilevered brass orbital arms at distinct radii and heights carrying Mercury, Earth with miniature orbiting Moon arm, Mars, and ringed Saturn",
        ],
        [
            "Turned mahogany plinth sits flat on y=0 with the central concentric drive column rising strictly vertically along (0, y, 0)",
            "All four horizontal radial planet arms attach cleanly to progressively lower concentric brass sleeves so arms never collide as they orbit past one another",
            "Each planet sphere sits atop a vertical riser pin anchored cleanly to its radial arm tip, with Saturn's tilted translucent ring disk clearing neighboring arms",
            "Base drive gears align coplanar at exact pitch-circle tangency around the pedestal deck",
        ],
        "Warm dramatic museum showcase lighting with golden glowing central solar orb casting soft radial light across polished brass arms and painted celestial spheres",
        [
            "ui.addSlider('Orbital Epoch', 0, 720, 90, 10, fn) advancing all four planet arms and Earth's Moon around their concentric shafts at distinct Keplerian gear ratios",
            "ui.addToggle('Solar Core Lamp', true, fn) toggling the glowing central sun sphere point light and brass sheen",
            "ui.addToggle('Continuous Motion', true, fn) toggling smooth live geared planetary rotation",
        ],
    ),
    _spec(
        "mechanical_jacquard_loom",
        "Mechanical Jacquard Weaving Loom",
        "A historic industrial timber-and-cast-iron mechanical Jacquard weaving loom seated on a planked textile mill floor, complete with counter-moving heddle harness frames, a wooden flying shuttle, an oscillating comb beater reed, and twin cylindrical warp and woven-cloth beams",
        [
            "four-post mortised hardwood-and-cast-iron loom box frame with overhead Jacquard pulley castle and lower foot treadles",
            "rear cylindrical warp yarn beam and front woven indigo-striped cloth take-up roller linked by taut angled warp threads",
            "two vertical wooden heddle harness frames suspended on upper pulley cords that rise and fall in opposite phase to open a crisp triangular warp shed",
            "pivoting lower beater-reed comb assembly carrying a pointed cherry-wood flying shuttle with brass tips and crimson weft bobbin",
        ],
        [
            "Planked mill floor slab and all four main loom corner posts sit solidly on y=0 in strict bilateral symmetry",
            "Rear warp roller and front cloth roller align strictly parallel horizontally inside their side frame journal bearings",
            "Both vertical heddle harness frames hang centered inside the loom castle without clipping the side posts, opening a clean gap for the shuttle",
            "Pointed wooden flying shuttle sits squarely on the beater raceway track clear of the reed comb teeth and glides horizontally across the warp width",
        ],
        "Warm sunlit historic textile-mill daylight casting crisp angled window light across oiled oak timbers, matte black iron brackets, and rich indigo-and-cream threads",
        [
            "ui.addSlider('Harness Shed Phase', -1.0, 1.0, 0.65, 0.05, fn) counter-lifting the twin heddle frames and shifting the angled warp thread planes",
            "ui.addSlider('Shuttle Throw X', -1.2, 1.2, 0.4, 0.1, fn) shooting the wooden flying shuttle across the open warp shed raceway",
            "ui.addSlider('Beater Reed Swing', 0, 28, 8, 2, fn) swinging the pivoted comb beater reed forward to pack the weft edge cleanly",
        ],
    ),
]


# ===========================================================================
# DOMAIN 4: NATURE (22 train, 3 val, 5 test = 30)
# ===========================================================================
NATURE_SPECS: list[dict[str, Any]] = [
    # --- Train (22) ---
    _spec(
        "coral_reef_atoll",
        "Tropical Coral Reef Island Atoll",
        "A stylized miniature tropical coral atoll rising from a translucent turquoise lagoon ringed by colorful branching reef heads, a sandy crescent spit, weathered volcanic reef boulders, and three leaning low-poly coconut palms",
        [
            "circular translucent turquoise lagoon water slab with deeper indigo perimeter ring resting cleanly on y=0",
            "sculpted cream-sand and volcanic-rock central island mound rising organically above the waterline",
            "three curved segmented coconut palm trunks topped with radiating geometric palm fronds and clustered coconuts",
            "colorful underwater and shoreline branching coral clusters and smooth bleached driftwood logs",
        ],
        [
            "Lagoon seabed slab rests at y=0 while the sandy island mound emerges continuously through the water surface without floating gaps",
            "All three curved palm trunks root firmly into the upper sandy island crown with clear spacing between trunks and boulders",
            "Reef coral clusters seat solidly on the shallow sandy lagoon shelf below and along the waterline without intersecting palm trunks",
        ],
        "Bright sunlit tropical noon sky with vibrant cyan lagoon speculars, warm golden sand bounce, and crisp swaying palm shadows",
        [
            "ui.addSlider('Tide Water Level', 0.15, 0.75, 0.38, 0.05, fn) raising or lowering the translucent turquoise lagoon surface around the sandspit",
            "ui.addSlider('Sun Tropical Angle', 15, 85, 55, 5, fn) sweeping tropical sun elevation across the reef and deepening lagoon reflections",
        ],
    ),
    _spec(
        "terraced_jade_waterfall",
        "Terraced Jade Cliff Waterfall",
        "A layered limestone canyon waterfall cascading across three mossy stepped rock ledges into concentric translucent jade plunge pools framed by stylized ferns and dark river cobbles",
        [
            "three stepped dark-slate and mossy-limestone rock cliff terraces rising smoothly from y=0",
            "continuous animated glossy white-and-cyan waterfall sheets plunging cleanly down each vertical cliff drop",
            "two stacked translucent jade-green water basins ringed with rounded river boulders and foamy splash rings",
            "clusters of radial emerald fern fronds and low gnarled cliffside shrubs anchoring the upper rock shelves",
        ],
        [
            "Lower pool bed and stacked cliff rock ledges sit solidly on y=0 with each upper tier overlapping securely onto the ledge behind it",
            "Waterfall ribbons align flush against the vertical drop faces and connect upper lip edges directly into the plunge pool splash rings below",
            "River boulders and fern clusters rest firmly atop horizontal rock shelves without floating or slicing through the falling water sheets",
        ],
        "Cool misty emerald gorge morning light with dappled golden sun shafts illuminating bright white waterfall foam against wet mossy rock",
        [
            "ui.addSlider('Cascade Flow Rate', 0.2, 2.5, 1.0, 0.1, fn) modulating waterfall sheet opacity, foam ring scale, and animated flow velocity",
            "ui.addToggle('Morning Sunbeam Mist', true, fn) toggling warm diagonal forest sunbeams and soft mist glow over the plunge pool",
        ],
    ),
    _spec(
        "sahara_palm_oasis",
        "Sahara Crescent Dune Oasis",
        "A serene desert spring oasis nestled inside a sculpted crescent of wind-rippled golden sand dunes, bordered by date palms, weathered sandstone outcrops, and a pitched striped nomad shade canopy",
        [
            "sculpted undulating golden-ochre crescent sand dune terrain framing a recessed central spring hollow",
            "reflective cobalt-teal desert spring pond nestled cleanly in the lowest basin hollow",
            "cluster of five tall tapered date palms with arched feathery canopies and hanging amber date clusters",
            "four-pole striped ochre-and-cream nomad fabric shade canopy with woven ground rug and ceramic water jugs",
        ],
        [
            "Sand dune base sits on y=0 with the recessed spring water plane seated cleanly inside the central basin without floating above dune slopes",
            "Date palm trunks and weathered sandstone rocks root squarely into the sandy pond bank with natural spacing",
            "All four canopy timber poles plant solidly into the dry sand terrace beside the pond, keeping the rug and clay jugs clear of water",
        ],
        "Rich arid golden-hour desert sunlight casting dramatic warm orange highlights and long violet shadows across rippled sand crests",
        [
            "ui.addSlider('Desert Sun Height', 8, 70, 26, 3, fn) shifting sunlight from scorching midday glare to deep red-gold desert sunset",
            "ui.addToggle('Camp Lanterns', false, fn) shifting to starry twilight blue and lighting warm brass lanterns beneath the nomad canopy",
        ],
    ),
    _spec(
        "pine_clearing_campfire",
        "Pine Forest Clearing Campfire",
        "A cozy alpine woodland clearing centered on a crackling stone-ringed campfire flanked by split log benches, a pitched canvas A-frame tent, stacked firewood, and a perimeter ring of faceted conifers",
        [
            "mossy pine-needle forest floor mound ringed by seven tiered low-poly evergreen spruce trees",
            "circular cobble stone fire pit enclosing crossed charred logs and layered glowing orange-yellow flame cones",
            "pitched triangular cream-canvas A-frame tent anchored by ridge poles and taut guy pegs",
            "two hewn split-log benches and a neatly stacked firewood rack positioned around the fire clearing",
        ],
        [
            "Forest clearing floor sits flat at y=0 with all conifer trunks, cobble fire-pit stones, tent base, and log benches grounded squarely",
            "Split-log benches face inward toward the stone fire ring at equal radial distance with zero clipping against the tent or tree trunks",
            "Charred firewood logs stack cleanly inside the stone circle with flame cones rising from the log intersection",
        ],
        "Cozy deep indigo woodland twilight illuminated primarily by flickering warm amber campfire glow and subtle cool moonlight rim highlights",
        [
            "ui.addSlider('Campfire Intensity', 0.2, 2.2, 1.2, 0.1, fn) scaling the glowing campfire flames and radial warm firelight intensity",
            "ui.addToggle('Day / Twilight Mode', false, fn) switching between bright crisp forest morning daylight and starry twilight campfire mood",
        ],
    ),
    _spec(
        "basalt_sea_stack",
        "Hexagonal Basalt Sea Stack Coast",
        "A dramatic volcanic coastline diorama composed of tightly packed hexagonal dark-basalt rock columns stepping up into a tall offshore sea stack surrounded by swirling ocean tidewater",
        [
            "dark teal textured sea-surface plane at y=0 with foamy white wave collars around the rocky bases",
            "stepped mainland cluster of twenty tightly packed hexagonal charcoal-basalt stone columns of varying heights",
            "tall freestanding offshore hexagonal basalt sea stack crowned with a tuft of bright emerald moss and a wind-bent coastal pine",
            "shallow reflective rock ledge shelf connecting the lower mainland columns at tide height",
        ],
        [
            "Sea plane and all basalt column footings ground cleanly at y=0 with adjacent hexagonal prism faces aligning snugly without chaotic overlap",
            "Offshore sea stack stands cleanly separated across a narrow channel of open ocean water from the mainland basalt ledge",
            "Wind-bent coastal pine roots squarely into the green moss cap atop the sea stack crown",
        ],
        "Moody North-Atlantic coastal overcast daylight with silver-blue rim highlights catching wet dark basalt bevels",
        [
            "ui.addSlider('Ocean Tide Surge', 0.1, 0.9, 0.35, 0.05, fn) raising or lowering the sea level and adjusting foam collar radius",
            "ui.addToggle('Storm Squall Mood', false, fn) deepening sky fog, increasing dramatic directional contrast, and pulsing coastal mist",
        ],
    ),
    _spec(
        "autumn_maple_stream",
        "Autumn Maple Boulder Stream",
        "A serene Japanese-inspired autumn woodland brook winding between mossy granite boulders under vivid crimson-and-amber Japanese maple trees crossed by flat river stepping stones",
        [
            "sculpted mossy creek banks dividing a sunken curved clear-water stream bed lined with smooth river pebbles",
            "five flat oval granite stepping stones spaced neatly across the shallow stream",
            "three gnarled dark-bark maple trees crowned with layered geometric crimson, vermilion, and gold foliage clusters",
            "weathered cedar trailside resting bench and fallen scattered scarlet leaf patches along the stream edge",
        ],
        [
            "Creek banks and sunken pebble bed ground cleanly at y=0 with the translucent stream water seated below bank rim height",
            "All five stepping stones sit firmly planted in the creek bed with dry flat tops protruding slightly above the water surface",
            "Maple tree trunks and cedar bench legs rest solidly on the mossy banks clear of the water channel and boulders",
        ],
        "Crisp golden-amber October afternoon sunlight filtering softly through scarlet foliage onto cool reflective creek water",
        [
            "ui.addSlider('Autumn Foliage Hue', 0, 100, 75, 5, fn) shifting tree canopies smoothly from late-summer emerald through gold to deep crimson",
            "ui.addToggle('Stream Shimmer Flow', true, fn) toggling animated water surface ripples and drifting surface highlights",
        ],
    ),
    _spec(
        "alpine_glacial_tarn",
        "Alpine Glacial Tarn Meadow",
        "A high-mountain cirque micro-landscape cradling a vivid turquoise meltwater tarn surrounded by faceted snow-dusted granite peaks, erratic boulders, spruce trees, and a stacked stone trail cairn",
        [
            "horseshoe ring of faceted grey-granite alpine peaks capped with crisp white snowfields rising behind the basin",
            "vivid crystalline turquoise glacial tarn pond resting flat inside the circular meadow hollow",
            "cluster of six pointed dark-green alpine spruces and angular granite erratic boulders along the shoreline",
            "conical stacked-stone mountain trail cairn perched on a flat foreground rock ledge",
        ],
        [
            "Meadow basin floor and rocky mountain skirts sit solidly at y=0 with the tarn water plane recessed cleanly inside the shoreline rim",
            "Spruce trees and erratic boulders plant firmly on the grassy meadow and rocky moraine slopes without floating",
            "Trail cairn stones stack vertically in tapering order directly atop the foreground granite slab with zero vertical gap",
        ],
        "Crisp high-altitude cobalt mountain sunlight producing brilliant white snow speculars and deep translucent alpine lake reflections",
        [
            "ui.addSlider('Snowline Elevation', 0.5, 3.2, 1.7, 0.1, fn) dynamically shifting the crisp white snowline height up or down the granite peaks",
            "ui.addSlider('Alpenglow Sun Angle', 5, 65, 38, 5, fn) transitioning from crisp midday blue to rose-gold sunset alpenglow on the summits",
        ],
    ),
    _spec(
        "bamboo_mist_grove",
        "Terraced Bamboo Mist Grove",
        "A tranquil mossy Zen hillside grove of tall segmented jade-green bamboo culms flanking a stone-flagged path and a trickling carved granite tsukubai water basin with bamboo spout",
        [
            "stepped velvet-moss hillside mound bisected by a winding flagstone walking path",
            "twenty-two tall segmented cylindrical bamboo stalks with nodal rings and delicate high leaf clusters",
            "carved round granite tsukubai water basin fed by a leaning hollow bamboo shishi-odoshi water spout over a pebble drain",
            "low woven split-bamboo garden border fence lining one curve of the stone pathway",
        ],
        [
            "Moss hillside and flagstone slabs rest squarely at y=0 with all bamboo stalks rooted firmly on either side of the walking path",
            "Granite water basin, pebble bed, and bamboo water spout stand flush atop a level mossy terrace with the spout tip aligned cleanly over the basin rim",
            "Woven border fence posts embed cleanly into the mound without intersecting bamboo culms or flagstones",
        ],
        "Soft diffused emerald morning mist filtering pale shafts of sunlight vertically through dense tall bamboo stalks",
        [
            "ui.addSlider('Grove Mist Density', 0.0, 1.0, 0.35, 0.05, fn) adjusting atmospheric forest fog density and soft green depth haze",
            "ui.addSlider('Wind Sway Bend', 0, 100, 30, 5, fn) bending the segmented bamboo stalks gracefully in a synchronized breeze",
        ],
    ),
    _spec(
        "redwood_hollow_stump",
        "Giant Redwood Mossy Clearing",
        "A cathedral-like coastal redwood grove diorama featuring massive fluted cinnamon-bark tree trunks, a giant hollow mossy nurse log spanning a fern-carpeted forest glade, and woodland boulders",
        [
            "rich undulating dark-loam and fern-carpeted forest floor slab resting on y=0",
            "four monumental fluted reddish-brown redwood trunks rising majestically along the clearing perimeter",
            "massive fallen hollow mossy nurse-log trunk resting cleanly across the center clearing with sprouting miniature saplings on top",
            "layered clusters of sword ferns, weathered granite mossy boulders, and glowing golden volumetric light-shaft cones",
        ],
        [
            "Forest floor base, four massive redwood root flares, mossy boulders, and the fallen nurse log rest solidly on y=0",
            "Miniature green redwood saplings root cleanly atop the upper curved bark ridge of the fallen nurse log with zero floating gap",
            "Volumetric sunbeam cones angle diagonally down between the towering trunks and are marked userData.floating = true",
        ],
        "Cathedral forest morning ambiance with cool deep green understory shadows pierced by warm golden angled sunbeams",
        [
            "ui.addSlider('Sunbeam Angle', -40, 40, 15, 5, fn) pivoting the diagonal golden light shafts and directional shadows across the clearing",
            "ui.addToggle('Cathedral Fog Rays', true, fn) toggling translucent volumetric forest light shafts and warm rim glow",
        ],
    ),
    _spec(
        "canyon_slot_arch",
        "Red-Rock Sandstone Natural Arch",
        "A sculpted desert canyon diorama showcasing a massive weathered red-orange sandstone natural bridge spanning a dry sandy wash, flanked by stratified cliff hoodoos and spiky desert agaves",
        [
            "layered red-ochre and terracotta desert floor wash incised with a shallow dry stream channel",
            "sculpted thick natural sandstone rock arch spanning cleanly between twin eroded canyon buttresses",
            "three tiered horizontal-banded sandstone hoodoo spires standing offset along the canyon rim",
            "clusters of radial blue-green geometric agave rosettes and tumbled sandstone talus boulders",
        ],
        [
            "Canyon wash floor and both massive sandstone arch abutments ground solidly at y=0",
            "Natural rock arch curves continuously overhead with a clear sunlit air portal underneath framing the distant hoodoo spires",
            "Talus boulders and desert agave rosettes seat flush on the canyon wash slopes without clipping the arch piers",
        ],
        "Vivid Southwestern sunset light igniting warm vermilion-orange sandstone bounce inside the arch underside against deep turquoise sky",
        [
            "ui.addSlider('Canyon Sun Elevation', 10, 75, 28, 5, fn) shifting sunlight elevation to sweep deep dramatic arch shadows across the canyon wash",
            "ui.addToggle('Golden Hour Glow', true, fn) switching between crisp desert noon light and warm crimson-amber sunset radiance",
        ],
    ),
    _spec(
        "volcanic_caldera_crater",
        "Volcanic Basalt Crater Lake",
        "A miniature sculpted volcanic cone diorama displaying a jagged dark obsidian caldera rim encircling an acidic turquoise crater lake beside an active glowing magma side-fissure ledge",
        [
            "tiered dark volcanic basalt cone massif sculpted with radial lava-flow ridges rising from y=0",
            "recessed jagged circular caldera bowl cradling a luminous translucent turquoise crater lake",
            "glowing incandescent orange-red side fissure vent and hardened dark-lava stream bench along the outer flank",
            "clustered pale-grey stylized rising steam puffs hovering cleanly above the fissure vent",
        ],
        [
            "Volcanic massif base skirts rest squarely on y=0 with the turquoise crater lake plane recessed securely inside the upper caldera rim",
            "Side magma fissure embeds cleanly into the dark basalt slope without detached floating lava strips",
            "Stylized rising steam puffs float above the glowing fissure and are explicitly marked userData.floating = true",
        ],
        "Dramatic stormy volcanic twilight contrasting intense molten-orange fissure glow against cool slate basalt and turquoise mineral water",
        [
            "ui.addSlider('Magma Glow Pulse', 0.2, 2.5, 1.4, 0.1, fn) intensifying the glowing orange lava fissure, emissive heat, and rising steam height",
            "ui.addToggle('Ash Cloud Twilight', true, fn) toggling between moody dark volcanic dusk and stark sunlit geological daylight",
        ],
    ),
    _spec(
        "cherry_blossom_islet",
        "Sakura Blossom Pond Islet",
        "A springtime ornamental pond diorama centered on a mossy stone-rimmed garden islet topped by two blossoming pink cherry trees, arched wooden foot-steps, and a carved stone yukimi lantern",
        [
            "reflective dark-emerald circular garden pond slab bordered by smooth mossy river cobbles",
            "raised central mossy garden islet connected to the bank by a short low arched cedar plank",
            "two twisted dark-bark sakura cherry trees crowned with lush layered blush-pink geometric blossom clusters",
            "carved three-legged granite snow-viewing yukimi lantern perched beside the islet shore",
        ],
        [
            "Pond basin and shoreline cobbles sit firmly on y=0 with the central mossy islet emerging continuously above water level",
            "Both sakura trunks and all three stone legs of the yukimi lantern rest solidly on the mossy islet ground with zero floating parts",
            "Low arched cedar plank lands cleanly on both the outer pond bank and the central islet edge",
        ],
        "Soft luminous spring morning sunlight casting delicate pink-tinted bounce across glossy reflective pond water",
        [
            "ui.addSlider('Blossom Density', 0.3, 1.3, 1.0, 0.1, fn) scaling lush pink sakura canopy puffs and scattered fallen petals on the pond surface",
            "ui.addToggle('Lantern Evening Glow', false, fn) shifting to soft lavender twilight and illuminating the warm stone yukimi lantern core",
        ],
    ),
    _spec(
        "tundra_birch_ridge",
        "Subarctic Birch & Lichen Ridge",
        "A crisp Nordic autumn subarctic ridge covered in pale silver-green lichen mounds, granite whaleback outcrops, white-barked paper birch trees in bright yellow leaf, and a painted wooden trail marker",
        [
            "undulating subarctic granite-and-lichen hillock ridge dotted with crimson bearberry moss patches",
            "five slender white-and-black-ringed silver birch trunks topped with vivid golden-yellow autumn leaf clusters",
            "smooth glacier-scoured grey granite outcrop boulders nested along the upper ridge crest",
            "weathered red-tipped wooden Nordic mountain trail marker post braced in a small collar of stones",
        ],
        [
            "Ridge base and granite whaleback outcrops rest firmly at y=0 with zero underside gaps",
            "All five slender birch trunks root securely into the pale lichen hillock with natural organic lean and clean trunk spacing",
            "Wooden trail marker post stands upright inside its stone collar atop the upper ridge clear of birch branches",
        ],
        "Crisp low-angle Nordic autumn sunlight bathing silver birch bark and golden leaves in clear cool-blue sky contrast",
        [
            "ui.addSlider('Low Sun Azimuth', 0, 360, 110, 10, fn) rotating the crisp low-angle arctic sun around the golden birch ridge",
            "ui.addToggle('First Frost Dusting', false, fn) frosting lichen knolls and boulder tops with a sparkling pale-white snow sheen",
        ],
    ),
    _spec(
        "marsh_cypress_bayou",
        "Misty Cypress Marsh Bayou",
        "An atmospheric southern wetland bayou featuring fluted buttress bald-cypress trunks emerging directly from mirror-still tea-colored swamp water amidst mossy cypress knees and a weathered moored timber skiff",
        [
            "dark amber-olive mirror-still marsh water basin framed by submerged silty floor and low sedge clumps",
            "four wide-buttressed fluted bald-cypress tree trunks rising directly out of the water with spreading flat olive-green canopies and hanging moss tendrils",
            "cluster of twelve conical woody cypress knees emerging smoothly through the water around the tree roots",
            "weathered flat-bottomed timber bayou skiff moored cleanly beside a leaning wooden mooring stake with resting paddle",
        ],
        [
            "Silty marsh bed grounds at y=0 while the dark reflective water surface sits steadily at y=0.35m",
            "All cypress trunks, cypress knees, and the wooden mooring stake anchor cleanly down into the marsh floor through the water",
            "Flat-bottomed wooden skiff floats cleanly flush at the y=0.35m waterline clear of every cypress trunk and knee",
        ],
        "Dreamy warm humid golden-green dawn mist diffusing sunlight horizontally across mossy branches and glossy dark swamp water",
        [
            "ui.addSlider('Bayou Mist Haze', 0.0, 1.0, 0.45, 0.05, fn) adjusting warm wetland fog thickness and golden dawn scatter",
            "ui.addToggle('Firefly Dusk', false, fn) shifting to warm indigo bayou dusk and lighting soft glowing amber firefly orbs above the water",
        ],
    ),
    _spec(
        "limestone_karst_pinnacles",
        "Misty Limestone Karst Pinnacles",
        "A Guilin-inspired miniature limestone river valley showcasing five towering fluted karst rock towers topped with emerald vegetation rising dramatically beside a winding jade river bend and bamboo raft",
        [
            "flat emerald-jade reflective river valley floor curving cleanly around a sandy shoreline shoal",
            "five towering steep fluted grey-limestone karst pinnacles of varied heights capped with lush mossy green crown tufts",
            "slender curving bamboo river raft with upturned bow poles resting cleanly on the jade river bend",
            "subtle tiered translucent horizontal mist veil bands drifting midway around the tall karst flanks",
        ],
        [
            "River water plane and shoreline shoal ground at y=0 with all five steep limestone karst towers rooted solidly into the base",
            "Bamboo raft sits cleanly flush on the jade river bend clear of the rocky karst bases",
            "Translucent mid-altitude mist bands float horizontally around the towers and are tagged userData.floating = true",
        ],
        "Poetic pastel dawn atmospheric perspective with pale apricot horizon light, soft layered blue-jade mist, and crisp tower silhouettes",
        [
            "ui.addSlider('Valley Mist Height', 0.5, 3.2, 1.6, 0.1, fn) raising or lowering the soft translucent mist veil bands along the karst peaks",
            "ui.addSlider('Raft Drift Progress', -1.8, 1.8, 0.0, 0.15, fn) gliding the bamboo river raft smoothly along the curving jade channel",
        ],
    ),
    _spec(
        "sunflower_terrace_hill",
        "Terraced Hillside Sunflower Meadow",
        "A sun-drenched Tuscan-style contoured agricultural hillside supported by dry-stone retaining walls, planted with neat curving rows of tall geometric golden sunflowers and a weathered wooden pasture stile",
        [
            "three gently curved stepped earth terraces framed by stacked warm limestone dry-stone retaining walls",
            "eighteen tall geometric golden sunflowers with dark textured seed discs, bright yellow petal rings, and broad green leaves arranged along the terrace tiers",
            "weathered timber step-over pasture stile straddling the lower dry-stone wall",
            "two slender Mediterranean cypress trees anchoring the upper crest corner",
        ],
        [
            "Lower meadow base, dry-stone retaining walls, and timber stile ground solidly on y=0",
            "All eighteen sunflower stems root firmly into the flat upper earth beds of their respective terraces with uniform spacing and zero overlapping heads",
            "Slender cypress trees stand cleanly on the upper terrace clear of the sunflower rows",
        ],
        "Radiant Mediterranean summer noon daylight with rich golden petal highlights, warm cream limestone bounce, and crisp directional shadows",
        [
            "ui.addSlider('Heliotropic Sun', -65, 65, 20, 5, fn) sweeping the sun across the sky while turning all eighteen sunflower heads synchronously to track the sun",
            "ui.addSlider('Bloom Scale', 0.5, 1.35, 1.0, 0.05, fn) scaling the radiant sunflower blossom heads and stem height smoothly",
        ],
    ),
    _spec(
        "arctic_iceberg_floe",
        "Polar Tabular Iceberg & Pack Floes",
        "A stark polar seascape featuring a faceted crystalline blue-white iceberg with a sculpted turquoise submerged keel, ringed by flat drifting sea-ice floes and low sculpted snow hummocks",
        [
            "deep translucent navy-teal polar ocean plane at y=0 revealing a faintly glowing aquamarine underwater zone",
            "dramatic angular faceted white-and-glacier-blue iceberg peak with a broader translucent cyan submerged keel beneath the waterline",
            "five polygonal tabular sea-ice pack floes floating cleanly around the central berg with crisp beveled snow rims",
            "subtle vertical shimmering aurora ribbon curtains glowing softly high in the polar sky",
        ],
        [
            "Ocean slab rests cleanly at y=0 while the central iceberg and five polygonal sea-ice floes sit flush along the ocean surface without interpenetrating",
            "Submerged iceberg keel extends directly downward from the above-water berg silhouette with shallow safe depth above y=-0.45",
            "Elevated sky aurora ribbons sit high above the seascape and are explicitly tagged userData.floating = true",
        ],
        "Crisp sub-zero polar twilight combining icy glacier-cyan specular facets with shimmering emerald-violet aurora sky light",
        [
            "ui.addToggle('Polar Aurora Night', true, fn) switching between crisp icy arctic midday sun and dramatic green-violet northern lights twilight",
            "ui.addSlider('Pack Ice Drift', 0, 100, 35, 5, fn) smoothly rotating and shifting the five tabular pack-ice floes outward around the central berg",
        ],
    ),
    _spec(
        "lavender_valley_rows",
        "Provencal Terraced Lavender Rows",
        "A fragrant sun-warmed limestone hillock planted with seven neat parallel raised earth ridges bursting with geometric violet-purple lavender mounds beside a rustic stacked stone shepherd cairn and olive tree",
        [
            "gently sloped sunlit ochre-limestone hillside terrain mound resting solidly on y=0",
            "seven strictly parallel contoured furrow ridges lined with dense faceted violet-and-indigo lavender bush clusters",
            "gnarled silver-green Mediterranean olive tree perched beside a rustic low circular dry-stone wall segment",
            "stacked weathered limestone trail marker hutlet tucked cleanly at the upper furrow headland",
        ],
        [
            "Hillside terrain base and dry-stone boundary wall sit solidly on y=0",
            "All seven lavender rows maintain crisp parallel spacing with clean pale-ochre soil walkways between every ridge",
            "Gnarled olive tree and stacked stone headland marker rest firmly atop the upper hill flank without clipping any lavender bush rows",
        ],
        "Warm late-afternoon Provencal golden sunlight casting long rhythmic shadows across alternating pale-soil and deep-violet lavender furrows",
        [
            "ui.addSlider('Lavender Bloom Peak', 0.2, 1.2, 1.0, 0.1, fn) shifting lavender rows from muted sage buds to vivid full-bloom royal violet",
            "ui.addSlider('Golden Sun Angle', 10, 70, 28, 5, fn) shifting late-afternoon raking light across the parallel lavender ridges",
        ],
    ),
    _spec(
        "mangrove_root_lagoon",
        "Tidal Mangrove Root Lagoon",
        "A serene coastal estuarine shoal where four arching mangrove trees stand on intricate tangled networks of arched stilt prop-roots stepping directly into shallow crystal-amber tidal water",
        [
            "shallow sandy estuarine seabed at y=0 topped by a clear translucent amber-teal tidal water sheet",
            "four spreading mangrove trees elevated on curved radial cylindrical stilt prop-root arches descending into the sandbar",
            "exposed curved white-sand tidal shoal bar dotted with ribbed conch shells and smooth coastal pebbles",
            "layered lush bright-emerald faceted leaf canopies shading the intricate stilt root galleries below",
        ],
        [
            "Estuarine seabed and exposed sandy shoal ground solidly at y=0 while the translucent tidal water covers the lower shoal channels",
            "Every mangrove trunk stands cleanly elevated on its radially arched prop-roots whose tips anchor firmly into the seabed with zero floating root ends",
            "Shells and pebbles sit flush on the exposed dry sandbar clear of the mangrove prop-root clusters",
        ],
        "Bright coastal morning sunlight streaming down through verdant mangrove canopies to cast dappled lace shadows across clear shallow water",
        [
            "ui.addSlider('Estuary Tide Height', 0.05, 0.65, 0.28, 0.05, fn) raising or lowering the clear tidal water sheet across the mangrove prop-roots",
            "ui.addToggle('Underwater Clarity', true, fn) toggling crystal-clear translucent lagoon water vs deeper reflective estuarine teal",
        ],
    ),
    _spec(
        "geothermal_travertine_pools",
        "Geothermal Travertine Terrace Pools",
        "A Pamukkale-inspired cascade of scalloped chalk-white calcium travertine rimstone terraces stepping down a gentle slope, each scalloped lip cradling glowing milky-turquoise thermal mineral water",
        [
            "five stacked crescent-shaped scalloped chalk-white limestone travertine rimstone terraces descending cleanly to y=0",
            "five tiered shimmering milky-turquoise and warm-amber geothermal mineral water sheets filling each terrace basin",
            "fluted stalactite-like white mineral-drip aprons sculpted along the outer curved rim walls of every step",
            "subtle billowing translucent thermal vapor wisps hovering softly above the warmest upper pool",
        ],
        [
            "Lowest travertine terrace base rests firmly on y=0 with each upper crescent basin seated squarely onto the terrace behind it",
            "Each turquoise mineral water sheet fits snugly inside its raised white scalloped rimstone lip without bleeding outside the walls",
            "Floating thermal steam puffs sit cleanly above the upper pools and are explicitly tagged userData.floating = true",
        ],
        "Luminous crisp sunlit highland daylight highlighting radiant chalk-white mineral rims against saturated opalescent cyan mineral water",
        [
            "ui.addSlider('Mineral Water Tint', 0, 100, 25, 5, fn) blending terrace pools from opalescent glacier turquoise to warm sulfur amber-gold",
            "ui.addToggle('Thermal Steam Plumes', true, fn) toggling rising translucent steam vapor and glowing warm underwater pool accents",
        ],
    ),
    _spec(
        "mossy_dolmen_clearing",
        "Mossy Megalithic Heath Clearing",
        "An ancient mist-veiled highland heath knoll centered on a monumental moss-draped prehistoric granite trilithon dolmen ringed by smaller weathered standing stones, heather shrubs, and gnarled hawthorns",
        [
            "domed emerald-and-heather moorland hillock resting squarely on y=0",
            "monumental prehistoric granite dolmen built from three massive upright megalith orthostats supporting a thick tilted faceted capstone",
            "outer partial ring of six shorter weathered lichen-speckled standing menhir stones",
            "twisted dark-bark hawthorn tree and violet-pink heather shrub clusters dotting the rocky heath",
        ],
        [
            "Moorland hillock, all three dolmen upright pillars, outer menhir stones, and hawthorn trunk ground firmly on y=0",
            "Heavy faceted granite capstone rests solidly in full contact atop all three upright megaliths with zero floating gap",
            "Outer ring of six standing stones spaces cleanly around the central dolmen clearing without blocking the front approach",
        ],
        "Atmospheric Celtic dawn twilight with cool misty slate-blue sky and a golden low-horizon sun shaft aligning directly through the dolmen arch",
        [
            "ui.addSlider('Solstice Sun Shaft', -50, 50, 0, 5, fn) aligning the low golden solstice sunrise beam straight through the trilithon portal",
            "ui.addToggle('Heath Dawn Mist', true, fn) toggling cool highland fog and subtle ancient carved rune glow on the central capstone",
        ],
    ),
    _spec(
        "monsoon_rice_paddies",
        "Contoured Mountain Rice Paddies",
        "A terraced Southeast-Asian hillside agricultural micro-landscape of five curving flooded rice paddy mirrors held by narrow mossy earthen bund walls, emerald rice-shoot tufts, and a wooden irrigation chute",
        [
            "five smoothly contoured stepped hillside earth terraces bounded by curved raised mud bund ridges",
            "five stepped sky-reflective flooded paddy water sheets nesting flush inside each terraced bund",
            "rows of miniature vibrant lime-green geometric rice-shoot tufts planted neatly along the lower three water terraces",
            "sloped split-bamboo water sluice pipe channeling water from the uppermost paddy down into the next basin beside a small thatched rain shelter",
        ],
        [
            "Hillside paddy base rests squarely on y=0 with each upper curved earth bund stacking cleanly behind the lower terrace",
            "Each flooded water mirror remains strictly level inside its enclosing bund rim with zero floating edges",
            "Thatched shelter posts and bamboo sluice supports plant firmly into the dry earth bund crests clear of the flooded beds",
        ],
        "Radiant golden sunrise lighting turning all five stepped water terraces into glowing apricot-and-cyan sky mirrors",
        [
            "ui.addSlider('Sunrise Sky Reflection', 0, 100, 65, 5, fn) shifting terrace water reflections and directional light from vibrant dawn gold to crisp midday blue",
            "ui.addSlider('Crop Growth Stage', 0, 100, 55, 5, fn) growing the neat flooded rice-shoot rows from freshly flooded mirror pools to lush emerald stalks",
        ],
    ),
    # --- Val (3) ---
    _spec(
        "fjord_cliff_headland",
        "Nordic Fjord Cliff Headland",
        "A sheer stratified dark-granite Nordic fjord promontory plunging dramatically into deep reflective fjord waters, crowned with windswept pine trees, glacial striations, and a painted wooden maritime beacon cairn",
        [
            "deep mirror-dark navy fjord water plane at y=0 lapping cleanly against a sharp angular granite headland cliff",
            "tiered faceted dark-slate headland cliff massif rising steeply with horizontal mossy rock benches",
            "four gnarled wind-swept Scots pine trees gripping the upper cliff ledges",
            "stacked white-washed stone coastal navigation cairn crowned with a wooden cross-beacon on the promontory tip",
        ],
        [
            "Fjord water slab and sheer cliff base anchor firmly at y=0 with clear crisp shoreline contact",
            "All four windswept pines and the white-washed navigation cairn rest squarely atop level upper cliff ledges with zero floating trunks",
            "Cairn beacon sits cleanly forward on the promontory tip unobstructed by the pine canopies behind it",
        ],
        "Crisp cool Scandinavian late-afternoon light casting long blue-grey cliff reflections across glassy dark fjord water",
        [
            "ui.addSlider('Fjord Mist Fog', 0.0, 1.0, 0.3, 0.05, fn) rolling translucent cold Nordic fjord mist across the cliff face and water surface",
            "ui.addSlider('Nordic Sun Azimuth', 0, 360, 145, 10, fn) rotating crisp coastal sunlight across the sheer granite facets",
        ],
    ),
    _spec(
        "cactus_mesa_badlands",
        "Saguaro Cactus Mesa Badlands",
        "An arid Sonoran desert mesa diorama featuring a flat-topped stratified terracotta sandstone butte rising over a cracked ochre desert plain studded with fluted branching saguaro cacti and barrel cacti",
        [
            "sculpted arid ochre desert floor laced with a shallow dry gravel arroyo wash resting on y=0",
            "steep flat-topped terracotta-and-buff layered sandstone mesa butte with talus scree apron",
            "five tall fluted cylindrical emerald saguaro cacti with signature upward-curving side arms",
            "scattered prickly-pear pads, ribbed spherical barrel cacti, and sun-bleached dry boulders",
        ],
        [
            "Desert floor, mesa talus apron, boulders, and all saguaro cactus bases rest solidly on y=0",
            "Every curved saguaro cactus arm joins cleanly into its main fluted stem at smooth elbow joints with zero detached floating segments",
            "Barrel cacti and desert rocks arrange naturally around the flat arroyo margin clear of the steep mesa walls",
        ],
        "Warm dramatic Sonoran sunset lighting painting the flat-topped terracotta mesa fiery coral-red against a deep indigo-violet sky",
        [
            "ui.addSlider('Desert Sunset Progress', 0, 100, 70, 5, fn) sweeping the sun from scorching desert midday down into fiery violet-amber dusk",
            "ui.addToggle('Cactus Crown Blooms', true, fn) blossoming bright cream-yellow spring flower crowns atop all saguaro stems and arms",
        ],
    ),
    _spec(
        "glowing_mushroom_grotto",
        "Bioluminescent Woodland Grotto",
        "A sheltered mossy woodland rocky overhang alcove cradling tiered clusters of glowing bioluminescent cyan-and-violet toadstool mushrooms beside a clear trickling forest brook and mossy stepping boulders",
        [
            "sculpted arched dark-slate mossy rock overhang shelter resting cleanly on a dark damp soil floor at y=0",
            "curving clear reflective woodland brook winding through mossy pebbles across the front grotto floor",
            "three tiered clusters of fourteen stylized curved-stem mushrooms with fluted translucent luminous cyan, teal, and violet caps",
            "delicate glowing spore dust motes drifting softly inside the sheltered rock hollow",
        ],
        [
            "Grotto soil floor, arched rock overhang piers, and mossy stream pebbles rest solidly on y=0",
            "All mushroom stems root cleanly into the damp mossy rock ledges and hollow floor beneath the overhang with zero floating caps",
            "Drifting glowing spore particles hover cleanly inside the grotto cavity and are tagged userData.floating = true",
        ],
        "Enchanted midnight forest twilight dominated by vivid bioluminescent cyan-violet mushroom point lights reflecting off the clear dark brook",
        [
            "ui.addSlider('Bioluminescence Glow', 0.2, 2.4, 1.3, 0.1, fn) boosting emissive mushroom cap radiance and colored pool reflections",
            "ui.addSlider('Palette Shift', 0, 100, 30, 5, fn) shifting mushroom bioluminescence smoothly between cool glacial cyan and mystical magenta-violet",
        ],
    ),
    # --- Test (5 — STRICT ZERO OVERLAP WITH TRAIN/VAL!) ---
    _spec(
        "salt_flat_polygon_crust",
        "Hexagonal Salt-Flat Brine Mirror",
        "A surreal high-altitude salt-flat micro-landscape patterned with crisp raised hexagonal polygonal salt-crust ridges framing shallow sky-reflective brine cells, flanked by three conical white salt-harvest heaps and timber survey stakes",
        [
            "wide flat crystalline white salt-pan slab on y=0 inlaid with an interlocking grid of nineteen raised hexagonal salt-ridge cells",
            "ultra-thin glossy sky-reflective shallow brine mirror layer pooling cleanly inside the polygonal crust depressions",
            "three stepped conical harvested white salt-crystal mounds stacked neatly along one flank with crisp faceted slopes",
            "two weathered dark-timber survey boundary posts connected by a taut sisal line and a rustic wooden harvest shovel leaning cleanly against a mound",
        ],
        [
            "Salt-pan crust slab, all raised polygonal ridge walls, conical salt mounds, and survey stakes rest solidly on y=0",
            "Interlocking hexagonal ridge cells tile seamlessly with uniform wall thickness and zero messy z-fighting against the recessed brine mirror plane",
            "Conical salt-harvest heaps sit cleanly spaced along the drier outer crust edge without burying the survey stakes",
            "Wooden harvest shovel leans with its blade planted on y=0 and handle resting cleanly tangent to the middle salt cone",
        ],
        "Luminous crisp Andean twilight sunrise bathing crisp white geometric salt ridges in soft rose-gold and pale cerulean sky mirror reflections",
        [
            "ui.addSlider('Brine Flood Depth', 0.0, 1.0, 0.55, 0.05, fn) flooding or drying the hexagonal cells from dry crystalline salt crust to full glassy sky mirror",
            "ui.addSlider('Horizon Dawn Tint', 0, 100, 65, 5, fn) shifting sky and brine-mirror color between blinding sunlit white noon and rose-violet twilight",
            "ui.addToggle('Ridge Relief Boost', false, fn) exaggerating polygonal salt-crust ridge height for crisp geometric inspection",
        ],
    ),
    _spec(
        "baobab_savanna_kopje",
        "Ancient Baobab Savanna Kopje",
        "An iconic sculptural African savanna micro-diorama anchored by an ancient thick bottle-trunk baobab tree rooted atop a stacked weathered granite kopje rock outcrop overlooking sun-baked red-ochre plains and a shallow clay waterhole",
        [
            "broad sculpted red-ochre savanna earth pad on y=0 indented with a shallow oval reflective clay-rimmed seasonal waterhole",
            "balanced stepped outcrop of smooth sun-weathered rounded granite kopje boulders rising behind the waterhole",
            "monumental swollen tapered silver-bark bottle-trunk baobab tree splitting high into seven twisting leafless-style sculptural root-like crown boughs topped with flat olive foliage pads",
            "scattered golden dry savanna grass tussocks and three smooth bleached acacia stones edging the waterhole",
        ],
        [
            "Savanna earth pad, granite kopje boulder cluster, grass tussocks, and waterhole rim sit solidly on y=0",
            "Monumental baobab bottle trunk roots squarely onto the central kopje terrace with visible flared buttress roots gripping the rock without floating",
            "All seven upper sculptural crown boughs branch continuously out from the trunk crown apex with flat olive foliage canopies seated cleanly at branch tips",
            "Oval seasonal clay waterhole rests cleanly recessed in the foreground earth pad clear of the kopje rocks",
        ],
        "Epic warm amber African sunset backlighting the massive sculptural baobab silhouette with rich burnt-sienna bounce and long dramatic shadows",
        [
            "ui.addSlider('Savanna Sun Height', 6, 65, 20, 3, fn) lowering the glowing amber sun across the horizon behind the baobab crown",
            "ui.addToggle('Wet / Dry Season', false, fn) shifting savanna ground and crown foliage between golden dry-season ochre and lush rainy-season green with fuller waterhole",
            "ui.addSlider('Canopy Foliage Fullness', 0.1, 1.2, 0.85, 0.05, fn) scaling the olive crown leaf clusters to inspect bare sculptural branch architecture",
        ],
    ),
    _spec(
        "split_amethyst_geode_shelf",
        "Split Giant Amethyst Crystal Outcrop",
        "A dramatic geological specimen micro-landscape featuring a massive weathered dark-basalt geode boulder cleaved cleanly into two facing hollow halves on a dark river-shingle terrace, exposing densely packed radiating hexagonal violet amethyst and white quartz crystal prisms",
        [
            "stepped dark river-shingle and slate mineral-quarry ground terrace resting solidly on y=0",
            "two massive hollowed weathered dark-basalt geode rock shells angled facing outward like an open clamshell with banded white agate rim liners",
            "over thirty-five faceted hexagonal pointed violet amethyst and translucent pale-quartz crystal prisms radiating inward from both hollow geode cavities",
            "three smaller standalone faceted smokey-quartz mineral clusters resting beside the main split geode on the slate ledge",
        ],
        [
            "Slate quarry terrace, both cleaved basalt geode halves, and all three satellite crystal clusters ground firmly on y=0",
            "Both cleaved geode shells sit separated cleanly by a narrow inspection gap with zero shell-to-shell clipping while mirroring complementary cavity profiles",
            "Every hexagonal amethyst crystal prism roots deeply inside its inner banded-agate cavity liner and points radially inward without poking out through the dark outer basalt shell",
            "Satellite crystal clusters rest squarely on the foreground shingle shelf clear of the main geode halves",
        ],
        "Crisp moody mineral-gallery spot lighting showcasing rich royal-violet translucent crystal facets, sparkling white specular edges, and dark matte basalt contrast",
        [
            "ui.addSlider('Geode Clamshell Angle', 15, 85, 48, 5, fn) pivoting the two cleaved basalt geode halves wider open or closer together cleanly on y=0",
            "ui.addSlider('Crystal Luminescence', 0.1, 1.8, 0.65, 0.05, fn) enhancing internal royal-violet mineral translucency and glowing cavity rim illumination",
            "ui.addToggle('Mineral UV Inspection', false, fn) switching to ultraviolet gallery illumination making hidden pale-calcite veins fluoresce bright cyan",
        ],
    ),
    _spec(
        "stratified_fossil_cliff",
        "Stratified Sedimentary Fossil Cliff",
        "A crisp educational geological cutaway diorama depicting a tilted four-band sedimentary coastal limestone cliff face above a sloped pebble scree beach, exposing three prominent sculpted spiral ribbed ammonite fossils and a contrasting vertical calcite mineral vein",
        [
            "sloped pale-grey coastal pebble shingle beach apron resting flush on y=0",
            "steep layered cliff block displaying four distinct angled sedimentary strata bands in cream chalk, ochre siltstone, slate shale, and buff limestone",
            "three large sculpted logarithmic-spiral ribbed ammonite fossil shells partially embedded cleanly along the lower dark shale stratum",
            "contrasting bright crystalline white diagonal calcite mineral vein cutting cleanly across the rock layers plus a brass-and-red geologist survey scale rod staked upright on the beach",
        ],
        [
            "Shingle beach apron, stepped sedimentary cliff block, and upright geologist scale rod rest solidly on y=0",
            "All four tilted sedimentary rock strata stack flush in watertight parallel bands with clean stepped horizontal bedding ledges",
            "All three spiral ribbed ammonite fossils embed cleanly into the exposed cliff face without floating off the rock or clipping each other",
            "Geologist survey rod stands strictly vertical on the foreground shingle apron clear of the lower scree slope",
        ],
        "Crisp bright coastal morning raking daylight angled obliquely across the cliff face to cast sharp dramatic relief shadows behind every spiral fossil rib",
        [
            "ui.addSlider('Raking Light Azimuth', -75, 75, 35, 5, fn) sweeping crisp oblique sunlight across the cliff face to accentuate spiral ammonite relief shadows",
            "ui.addSlider('Strata Explode Offset', 0.0, 0.6, 0.0, 0.05, fn) vertically separating the four sedimentary bedding layers cleanly for geological inspection",
            "ui.addToggle('Highlight Fossils & Vein', false, fn) subtly illuminating the embedded ammonite spirals and diagonal calcite vein with warm museum contrast",
        ],
    ),
    _spec(
        "beaver_timber_pond_dam",
        "Curved Woodland Beaver Dam & Pond",
        "A rich freshwater ecology diorama where an arched interwoven beaver dam of pale gnawed logs and mud spans cleanly between rocky mossy stream banks, impounding a high calm upper pond behind a glistening spillway waterfall into a lower creek beside a domed mud-and-stick beaver lodge",
        [
            "stepped mossy rocky creek banks descending cleanly from an elevated upper pond shelf down to a lower stream bed on y=0",
            "curved arched interwoven dam wall constructed from stacked diagonal debarked pale timber logs packed with dark river mud",
            "two distinct reflective translucent water levels: a calm high impounded upper pond and a lower receiving creek linked by glistening spillway water ribbons pouring over the dam crest",
            "conical dome-shaped interwoven stick-and-mud beaver lodge nestled solidly along the upper pond shoreline flanked by four pointed gnawed tree stumps",
        ],
        [
            "Lower creek bed, stepped rocky banks, arched timber dam foundation, domed beaver lodge, and gnawed stumps ground firmly on y=0 or their respective bank benches",
            "Curved timber dam seals cleanly bank-to-bank directly holding back the elevated upper pond water edge with zero side leakage gaps",
            "Spillway water sheets drop flush down the front outer face of the arched dam directly into foamy ripples in the lower creek",
            "Conical stick beaver lodge rests half-anchored on the upper pond shore cleanly separated from the arched dam wall",
        ],
        "Fresh golden-morning temperate woodland daylight highlighting glossy ripples across both tiered water levels, crisp pale gnawed wood cones, and lush bank moss",
        [
            "ui.addSlider('Upper Pond Water Level', 0.5, 1.35, 1.05, 0.05, fn) raising or lowering the impounded upper pond level and modulating spillway cascade intensity",
            "ui.addToggle('Lodge Cutaway View', false, fn) toggling the front half of the domed stick lodge semi-transparent to reveal its dry elevated interior chamber and underwater entry",
            "ui.addSlider('Woodland Sun Elevation', 12, 72, 40, 5, fn) shifting crisp morning sun reflections across both upper and lower water pools",
        ],
    ),
]



# ===========================================================================
# DOMAIN 5: SCIFI_SPACE (22 train, 3 val, 5 test = 30)
# ===========================================================================
SCIFI_SPACE_SPECS: list[dict[str, Any]] = [
    # --- Train (22) ---
    _spec(
        "torus_orbital_station",
        "Rotating Torus Orbital Space Station",
        "A classic hard-sci-fi Stanford-torus orbital space station centered on a cylindrical zero-G docking hub linked by four radial elevator spokes to a segmented artificial-gravity habitat ring flanked by glowing radiator wings",
        [
            "central white-and-titanium cylindrical docking spindle hub topped with twin axial airlock ports and comms antenna array",
            "four equally spaced radial pressurized spoke tubes connecting the central hub cleanly out to the main torus perimeter",
            "segmented metallic habitat torus ring lined with lit cyan viewport window strips and exterior structural truss ribs",
            "two opposing flat golden-amber thermal radiator fin wings projecting symmetrically from the lower non-rotating docking hub",
        ],
        [
            "Station assembly floats freely in deep starfield space centered cleanly around (0, 2.2, 0) with all orbiting/suspended space groups explicitly tagged userData.floating = true",
            "All four radial spokes align at exact 90-degree symmetry joining the central spindle sleeve cleanly into the inner habitat torus wall with zero gaps",
            "Opposing thermal radiator fins extend symmetrically from the stationary hub shaft clear of the rotating habitat ring",
        ],
        "High-contrast deep-space orbital lighting with stark bright white solar key light, subtle blue planetary earthshine bounce from below, and luminous cyan station windows",
        [
            "ui.addSlider('Ring Spin Speed', 0.0, 2.5, 0.8, 0.1, fn) rotating the segmented habitat ring and four spokes cleanly around the hub axis while stepping phase immediately",
            "ui.addToggle('Habitat Window Lights', true, fn) switching emissive cyan viewport strips and red-green docking beacon strobes",
        ],
    ),
    _spec(
        "ringed_gas_giant_system",
        "Ringed Gas Giant Orbital System",
        "A cinematic miniature planetary orbital diorama showcasing a banded amber-and-ochre gas giant planet tilted on its axis, encircled by concentric translucent ice-dust rings, three distinct orbiting cratered moons, and a starry deep-space backdrop",
        [
            "banded atmospheric gas-giant planet sphere tilted at 24 degrees with subtle procedural cloud belt texture",
            "three concentric translucent coplanar planetary ring bands separated by a crisp dark Cassini-style division gap",
            "three distinct orbiting moons (icy pale moon, volcanic sulfur moon, and rocky shepherd moon) positioned at distinct orbital radii",
            "dense procedural starfield backdrop sphere and subtle atmospheric Fresnel-like rim halo",
        ],
        [
            "Gas giant planet centers cleanly at (0, 2.2, 0) with all cosmic bodies tagged userData.floating = true",
            "All three concentric translucent rings lie strictly coplanar in the planet's tilted equatorial plane with clean radial gap separation and zero clipping into the planet sphere",
            "All three moons orbit cleanly outside the dense inner ring bands at distinct radii and angular positions without colliding",
        ],
        "Dramatic hard-edge deep-space solar illumination casting a crisp shadow cone across the rear arc of the planetary rings against an inky star-speckled cosmos",
        [
            "ui.addSlider('Orbital Phase', 0, 360, 45, 5, fn) advancing all three moons immediately along their tilted orbital trajectories around the gas giant",
            "ui.addSlider('Axial Ring Tilt', 0, 45, 24, 3, fn) tilting the planet, concentric rings, and orbital plane together for dramatic composition",
        ],
    ),
    _spec(
        "lunar_habitat_outpost",
        "Lunar Dome Habitat Outpost",
        "A bright sunlit lunar surface research outpost seated on cratered grey lunar regolith, linking twin ribbed pressurized habitat domes via an armored airlock corridor beside a parabolic Earth-link dish and raised landing pad",
        [
            "sculpted grey lunar regolith crater terrain pad resting solidly on y=0 with two rimmed micro-craters",
            "two ribbed white pressurized geodesic-ribbed habitat domes connected cleanly by a cylindrical armored airlock corridor",
            "articulated brushed-metal parabolic communications dish mounted on a braced tripod beside twin dark-blue photovoltaic solar wings",
            "octagonal concrete-sintered lunar landing pad marked with glowing amber approach corner beacons",
        ],
        [
            "Lunar terrain base, both habitat dome foundation rings, communications tripod, solar wing masts, and octagonal landing pad sit firmly on y=0",
            "Pressurized airlock corridor joins cleanly face-to-face into both habitat dome bulkheads with zero floating gap or awkward overlap",
            "Landing pad sits cleanly offset to one flank of the habitat domes leaving clear blast clearance",
        ],
        "Stark airless lunar daylight with razor-sharp black shadows, bright sunlit white regolith highlights, and glowing amber pad beacons against a pitch-black starry sky",
        [
            "ui.addSlider('Lunar Sun Angle', 8, 75, 24, 3, fn) raking stark low-angle lunar sunlight across the craters and lengthening crisp black shadows",
            "ui.addToggle('Outpost Night Beacons', true, fn) toggling illuminated habitat viewports, landing pad corner lights, and red comms mast strobes",
        ],
    ),
    _spec(
        "plasma_energy_beacon",
        "Crystalline Plasma Energy Beacon Tower",
        "A monumental sci-fi planetary relay energy spire anchored on a stepped dark-alloy hexagonal baseplate, featuring three curved armored field-focusing fins embracing a levitating pulsing cyan plasma core and concentric energy rings",
        [
            "two-tier chamfered dark-titanium hexagonal base plinth on y=0 inlaid with glowing cyan circuit conduit channels",
            "three tall swept metallic field-focusing pylons arranged at exact 120-degree radial symmetry leaning inward around the central core shaft",
            "levitating faceted translucent cyan plasma crystal core framed by three counter-tilted glowing containment emitter rings",
            "perimeter array of six low angled capacitor heat-sink pods grounding radially around the outer plinth",
        ],
        [
            "Hexagonal alloy baseplate, all three curved focusing pylons, and six perimeter capacitor pods rest solidly on y=0 in strict 120-degree radial symmetry",
            "Levitating central plasma crystal and concentric energy rings float centered cleanly inside the hollow pylon cradle clear of the metallic fins and are tagged userData.floating = true",
            "Six perimeter capacitor pods sit evenly around the outer chamfered ledge without clipping the main focusing pylons",
        ],
        "Dramatic dark alien twilight illuminated primarily by vibrant cyan-blue radial plasma light reflecting off brushed gunmetal armor and warm amber status LEDs",
        [
            "ui.addSlider('Plasma Output', 0.2, 2.5, 1.3, 0.1, fn) scaling core crystal emissive glow, expanding containment ring separation, and boosting cyan light intensity",
            "ui.addSlider('Core Harmonic Mode', 0, 100, 30, 5, fn) shifting plasma energy signature smoothly from glacial cyan through emerald to high-energy magenta",
        ],
    ),
    _spec(
        "orbital_drydock_gantry",
        "Deep-Space Shipyard Drydock Cradle",
        "An industrial zero-G orbital shipyard berth built from an open rectangular yellow-and-gunmetal space-frame truss cage cradling a docked wedge-shaped star-frigate hull serviced by twin articulated manipulator arms",
        [
            "open rectangular structural box-truss orbital drydock frame composed of longitudinal spine girders and four illuminated perimeter rib arches",
            "sleek angular grey-and-white geometric star-frigate hull positioned cleanly centered inside the drydock cradle with glowing blue engine bells",
            "two multi-jointed industrial yellow robotic maintenance gantry arms mounted on opposite inner truss rails",
            "docking collar umbilical tube and glowing amber work-bay floodlight clusters ringing the four rib arches",
        ],
        [
            "Entire orbital drydock cradle and docked star-frigate float cleanly in deep space around (0, 2.0, 0) tagged userData.floating = true",
            "Star-frigate hull centers squarely along the drydock longitudinal axis with generous open maintenance clearance inside all four outer rib arches",
            "Both articulated manipulator arms anchor firmly onto opposite truss rail carriages without penetrating the frigate hull plating",
        ],
        "High-contrast industrial space-dock lighting combining cold crisp starlight, warm amber welding work-lamps, and cool blue docked-engine idle glow",
        [
            "ui.addSlider('Gantry Arm Position', -2.0, 2.0, 0.2, 0.2, fn) sliding both robotic maintenance arms smoothly along the drydock truss rails",
            "ui.addToggle('Thruster Test Fire', false, fn) igniting glowing translucent blue plasma test plumes from the frigate rear engine nozzles",
        ],
    ),
    _spec(
        "mars_hydroponic_biohub",
        "Martian Pressurized Hydroponic Dome",
        "A red-planet agricultural colony unit planted on dusty rust-red Martian soil, consisting of an elongated ribbed transparent arched greenhouse vault filled with multi-tier magenta-lit hydroponic crop racks and external cylindrical liquid-oxygen tanks",
        [
            "sculpted rust-red Martian regolith pad with scattered basalt stones resting firmly on y=0",
            "elongated semicircular ribbed titanium-and-glass pressurized greenhouse barrel vault with front rectangular pressure airlock door",
            "two parallel three-tier metallic hydroponic rack rows inside the transparent vault populated with vivid emerald leafy trays under glowing magenta-pink grow-light bars",
            "twin horizontal white pressurized oxygen and water storage tanks mounted on steel cradles beside the outer vault wall with connecting manifold pipes",
        ],
        [
            "Martian terrain pad, greenhouse foundation curb, airlock threshold, and exterior tank steel cradles rest solidly on y=0",
            "Both three-tier interior hydroponic rack rows align cleanly parallel along the central walkway inside the transparent barrel vault without clipping the curved glass ribs",
            "Exterior oxygen/water tanks connect cleanly via horizontal piping straight into the side service manifold clear of the front airlock",
        ],
        "Dusty salmon-peach Martian twilight sky contrasting dramatically with vibrant interior magenta-purple botanical grow lamps and crisp emerald foliage",
        [
            "ui.addToggle('Grow-Lamp Spectrum', true, fn) switching interior rack LEDs between vivid magenta horticultural grow-light and crisp white inspection light",
            "ui.addSlider('Glass Vault Opacity', 0.1, 0.7, 0.28, 0.05, fn) adjusting pressurized glazing opacity to inspect the tiered green crop trays clearly",
        ],
    ),
    _spec(
        "asteroid_mining_rig",
        "Tethered Asteroid Mining Rig",
        "A rugged deep-space mineral extraction setup clamped securely onto a faceted dark metallic-silicate asteroid rock, featuring a braced yellow-steel drill derrick tower, central rotary auger bore, twin glowing ore-bin pods, and stabilization thrusters",
        [
            "irregular faceted dark-iron-and-slate asteroid boulder centered in space with scattered surface craters",
            "four-legged braced industrial yellow truss mining derrick clamped solidly onto the upper flat asteroid plateau via hydraulic anchor pads",
            "vertical heavy helical steel rotary mining auger drill column descending straight into a glowing cracked mineral bore-hole",
            "twin detachable ribbed cylindrical ore-containment pods docked symmetrically on opposite derrick cross-arms",
        ],
        [
            "Asteroid rock and attached mining rig float cleanly in deep starfield space around (0, 2.1, 0) tagged userData.floating = true",
            "All four derrick hydraulic anchor pads press flush onto the upper asteroid surface without hovering above the rock facets",
            "Central rotary drill shaft aligns strictly vertical along the derrick axis straight into the glowing borehole while both ore pods mirror cleanly left and right",
        ],
        "Stark deep-space industrial lighting with harsh white directional sun, bright yellow hazard beacons, and warm amber glowing borehole illumination",
        [
            "ui.addSlider('Drill Bore Depth', 0, 100, 55, 5, fn) plunging and spinning the central rotary mining auger deeper into the glowing asteroid core",
            "ui.addToggle('Work Floodlights', true, fn) toggling bright industrial LED spotlights mounted around the derrick collar and ore pods",
        ],
    ),
    _spec(
        "cryo_stasis_chamber",
        "Starship Cryo-Stasis Chamber Bay",
        "A sleek symmetrical starship hibernation bay built on a glowing octagonal composite deck floor, arranging six radially angled frosted-glass vertical cryo-stasis pods facing a central illuminated holographic status column",
        [
            "beveled octagonal metallic starship deck floor on y=0 accented with inlaid cyan conduit strips and perimeter hazard bevels",
            "six sleek vertical elliptical brushed-white-and-teal cryo-stasis pods arranged in strict 60-degree radial symmetry with tinted translucent glass canopies",
            "central tiered cylindrical holographic diagnostic pedestal projecting translucent rotating cyan data rings overhead",
            "radial overhead steel umbilical coolant pipes arching cleanly from the central pillar cap out to the top of each cryo pod",
        ],
        [
            "Octagonal deck floor, all six radial cryo-pod plinths, and the central diagnostic pedestal rest solidly flush on y=0",
            "All six cryo-stasis pods sit at equal radius facing strictly inward toward the central pillar with uniform angular gaps and zero clipping",
            "Overhead curved coolant umbilical pipes bridge cleanly from the top central collar directly into each pod crown",
        ],
        "Cool clinical deep-space starship ambiance dominated by crisp cyan biostatus ring glow, frosted icy glass reflections, and brushed matte titanium",
        [
            "ui.addSlider('Pod Canopy Open', 0, 65, 18, 5, fn) hinging all six translucent frosted-glass cryo-stasis canopies smoothly open simultaneously",
            "ui.addToggle('Wake Alert Mode', false, fn) transitioning bay status rings and holographic pillar from calm cryo-blue to bright amber revival alert",
        ],
    ),
    _spec(
        "warp_jump_gate",
        "Interstellar Warp Jump Ring Gate",
        "A monumental deep-space transit megastructure consisting of a huge segmented octagonal-circular armored jump ring braced by four projecting magnetic accelerator fins enclosing a shimmering swirling translucent cyan-violet event horizon",
        [
            "massive segmented gunmetal-and-white armored outer jump ring studded with radial glowing emitter chevron blocks",
            "four symmetrical projecting magnetic accelerator stabilizer fins anchored at cardinal points around the outer ring perimeter",
            "shimmering translucent cyan-and-indigo circular warp-portal energy membrane filling the inner gate aperture",
            "two miniature beacon guide pylons framing the front approach corridor in bilateral symmetry",
        ],
        [
            "Entire deep-space jump gate assembly floats cleanly in open starfield centered around (0, 2.4, 0) tagged userData.floating = true",
            "All four cardinal accelerator fins bolt flush onto the outer segmented ring at exact 90-degree symmetry",
            "Translucent swirling portal disc fits cleanly concentrically inside the inner ring aperture with zero protruding edge bleed",
        ],
        "Cinematic high-contrast cosmic lighting with intense luminous cyan-violet energy iris radiance reflecting crisply off beveled dark titanium armor",
        [
            "ui.addToggle('Engage Warp Iris', true, fn) igniting or shutting down the translucent glowing warp portal membrane and chevron lock emitters",
            "ui.addSlider('Portal Charge', 0.2, 2.2, 1.2, 0.1, fn) intensifying chevron glow, accelerating energy iris swirl, and boosting radial cyan light",
        ],
    ),
    _spec(
        "terraforming_atmosphere_spire",
        "Planetary Terraforming Condenser Spire",
        "A colossal industrial exoplanet atmospheric processor planted on cracked basalt wastelands via three massive armored tripod blast-legs supporting a towering ribbed vertical ion-condenser stack crowned with glowing cyan ionization halos",
        [
            "cracked dark volcanic exoplanet terrain pad resting cleanly on y=0 with subtle rock scatter",
            "three heavy outward-splayed armored steel tripod foundation legs converging upward into an octagonal turbine plenum housing",
            "towering tapered ribbed metallic atmospheric condenser chimney ringed by three concentric glowing cyan ionization halo coils",
            "translucent upward-drifting pale atmospheric vapor plume rising cleanly above the open top chimney throat",
        ],
        [
            "Exoplanet ground pad and all three armored tripod footpads ground squarely on y=0 in exact 120-degree symmetry",
            "Central ribbed chimney rises strictly vertically from the octagonal turbine plenum while all three glowing halo coils align concentrically around the stack",
            "Translucent rising vapor cloud puffs hover cleanly above the top chimney opening and are tagged userData.floating = true",
        ],
        "Dramatic stormy dusty-orange exoplanet atmosphere pierced by piercing electric-cyan ionization rings and warm warning beacon dots",
        [
            "ui.addSlider('Ionizer Output', 0.2, 2.2, 1.2, 0.1, fn) boosting concentric cyan halo ring intensity, upward vapor plume height, and turbine glow",
            "ui.addToggle('Sky Clearing Stage', false, fn) shifting exoplanet sky from dusty toxic rust-orange to clearer terraformed blue-grey twilight",
        ],
    ),
    _spec(
        "cybernetic_monolith_altar",
        "Alien Geometric Monolith Array",
        "An enigmatic extraterrestrial precursor sanctuary resting on a stepped obsidian polygonal dais, centered on a tall split black-and-gold levitating geometric monolith obelisk flanked by four smaller hovering rune pillars",
        [
            "three-tier stepped matte-obsidian octagonal sanctuary dais resting cleanly on y=0 inlaid with glowing gold-amber geometric circuit bands",
            "tall towering split obsidian monolith obelisk split horizontally across its waist to expose a pulsing golden levitation core gap",
            "four smaller faceted black-and-gold hovering satellite rune obelisks spaced symmetrically at the four diagonal dais corners",
            "subtle concentric rotating golden geometric astrolabe rings orbiting smoothly around the monolith core gap",
        ],
        [
            "Stepped obsidian dais sits squarely on y=0 with the lower monolith pedestal base anchored cleanly at the exact dais center",
            "Upper split monolith spire, glowing core gap rings, and four satellite rune pillars hover cleanly above the dais tagged userData.floating = true",
            "All four corner satellite pillars mirror symmetrically along the diagonal axes without clipping the central monolith",
        ],
        "Mysterious deep-violet alien twilight dominated by warm radiant golden monolith emission casting crisp specular reflections across glossy obsidian steps",
        [
            "ui.addSlider('Levitation Surge', 0.1, 1.5, 0.6, 0.05, fn) elevating the upper split monolith spire and four satellite rune pillars smoothly upward while widening the golden core gap",
            "ui.addToggle('Precursor Awakening', true, fn) pulsing warm golden dais inlays and rotating concentric astrolabe energy rings",
        ],
    ),
    _spec(
        "quantum_mainframe_core",
        "Quantum Computing Core Chamber",
        "A futuristic cryogenics laboratory showcase displaying a gleaming gold-plated tiered chandelier-style quantum dilution refrigerator suspended inside an open cylindrical glass frame over a raised illuminated circular server deck",
        [
            "raised circular matte-black-and-white cleanroom server deck resting solidly on y=0 ringed by four angled server rack cabinets",
            "four slender brushed-chrome perimeter frame columns supporting a circular top cryogenic manifold crown plate",
            "tiered golden chandelier quantum processor assembly composed of five stacked progressively smaller gold-plated thermal plates linked by vertical copper coaxial tubes",
            "glowing cyan holographic qubit-state lattice sphere shimmering directly beneath the lowest gold processor stage",
        ],
        [
            "Circular server deck, four curved outer server racks, and four chrome canopy frame columns sit solidly on y=0 in clean 90-degree symmetry",
            "All five gold thermal chandelier plates stack concentrically straight down from the upper crown plate along (0, y, 0) connected cleanly by slender coaxial rods",
            "Perimeter server cabinets sit cleanly spaced around the outer deck ring with wide radial walkway clearance around the quantum chandelier",
        ],
        "Ultra-clean futuristic laboratory studio lighting showcasing dazzling brushed-gold metallic speculars, crisp white cleanroom surfaces, and electric-cyan status accents",
        [
            "ui.addSlider('Cryo Shield Lower', 0, 100, 20, 5, fn) lowering or raising a translucent ribbed cylindrical cryogenic vacuum shield cleanly around the golden chandelier",
            "ui.addToggle('Qubit Coherence Glow', true, fn) energizing the glowing cyan bottom processor chip lattice and blinking server rack LED strips",
        ],
    ),
    _spec(
        "suborbital_shuttle_launchpad",
        "Suborbital Shuttle Launchpad Complex",
        "A crisp sci-fi orbital launch complex featuring a sloped concrete flame-trench launch deck, an upright delta-wing metallic suborbital shuttle clamped vertically onto launch pylons, and a tall red skeletal umbilical gantry tower",
        [
            "elevated sloped reinforced-concrete launchpad apron on y=0 carved with a central dark recessed flame-deflector trench",
            "upright sleek white-and-charcoal delta-wing suborbital shuttle standing vertically over the central launch ring held by four base hold-down clamps",
            "tall red steel-lattice umbilical service gantry tower planted beside the launch ring with two hinged horizontal crew-access swing arms",
            "four tall corner lightning-protection masts flanking the outer launchpad apron symmetrically",
        ],
        [
            "Concrete launch apron, red umbilical gantry base, and all four corner lightning masts stand solidly on y=0",
            "Suborbital shuttle sits vertically centered over the flame trench supported directly by the four hold-down clamps with zero floating gap",
            "Hinged gantry swing arms extend cleanly toward the shuttle fuselage without slicing through its delta wings",
        ],
        "Dramatic pre-dawn spaceport floodlighting with vivid white-blue xenon pad towers illuminating the pristine white shuttle hull against a deep indigo dawn sky",
        [
            "ui.addSlider('Umbilical Arms Retract', 0, 90, 15, 5, fn) swinging both hinged red gantry access arms cleanly back away from the shuttle fuselage",
            "ui.addToggle('Main Engine Ignition', false, fn) igniting bright orange-white exhaust flames and glowing flame-trench light beneath the shuttle nozzles",
        ],
    ),
    _spec(
        "deep_space_relay_satellite",
        "Deep-Space Parabolic Relay Probe",
        "A detailed procedural deep-space communications probe suspended in dark starfield cosmos, built around a gold-foil-wrapped octagonal spacecraft bus flanked by two long articulated blue solar arrays and crowned with a large high-gain parabolic mesh dish",
        [
            "faceted octagonal gold-MLI thermal-foil central spacecraft bus fitted with instrument louvers and star-tracker pods",
            "large upward-facing white-and-silver parabolic high-gain communications dish with central tripod feed horn mounted cleanly atop the bus",
            "two opposing long articulated dark-blue grid-patterned solar array wings extending symmetrically along the X axis from hinge yokes",
            "slender rear lattice magnetometer boom and twin canted attitude-control thruster quads",
        ],
        [
            "Entire deep-space probe assembly floats cleanly in dark space centered around (0, 2.2, 0) tagged userData.floating = true",
            "Both long articulated solar wings extend symmetrically outward in exact mirror alignment from the left and right octagonal bus faces",
            "Parabolic dish mounts coaxially atop the upper bus collar while the slender magnetometer boom extends cleanly out the opposite lower/rear port",
        ],
        "Crisp bright solar illumination highlighting crinkled gold thermal foil speculars, deep metallic photovoltaic blue wings, and stark deep-space shadow contrast",
        [
            "ui.addSlider('Solar Wing Deploy', 0, 100, 100, 5, fn) folding or unfolding both opposing segmented solar array wings symmetrically around their bus hinges",
            "ui.addSlider('Dish Target Gimbal', -40, 40, 10, 5, fn) pitching the high-gain parabolic dish and tripod feed horn smoothly to track Earth",
        ],
    ),
    _spec(
        "exoplanet_ice_research_pod",
        "Exoplanet Cryo-Ice Research Station",
        "A hardy polar-exoplanet science outpost perched above jagged translucent glacier-blue alien ice crust on six hydraulic telescoping legs, featuring an insulated hexagonal orange-and-white lab module, heated stair ramp, and core-drilling mast",
        [
            "faceted jagged glacier-blue alien ice-crust terrain slab resting solidly on y=0 with translucent crystalline ridges",
            "six splayed dark-titanium hydraulic leveling legs anchored firmly into the ice crust via wide circular snow-footpads",
            "elevated chamfered hexagonal white-and-international-orange insulated laboratory pod featuring recessed warm-lit trapezoidal viewports and rooftop comms dome",
            "sloped grated aluminum entry stair ramp descending cleanly from the front airlock hatch onto a flat foreground ice shelf plus a side vertical ice-core drill rig",
        ],
        [
            "Alien ice terrain, all six splayed hydraulic footpads, bottom of the entry stair ramp, and ice-core drill footing rest firmly on the ice surface without floating",
            "Hexagonal laboratory cabin centers cleanly atop the six converging leg struts with warm interior lighting visible through recessed viewports",
            "Side ice-core drill mast mounts clearly beside one flank without clipping the hydraulic legs or entry stairs",
        ],
        "Stark frigid alien twilight contrasting frosty glacier-cyan ice reflections with bold safety-orange cabin panels and cozy warm amber interior window glow",
        [
            "ui.addSlider('Hydraulic Stilt Lift', 0.6, 1.8, 1.15, 0.05, fn) raising or lowering the entire hexagonal research pod smoothly along its six hydraulic leg pistons",
            "ui.addToggle('Blizzard Beacon Mode', true, fn) toggling exterior roof amber strobe, bright work floodlights, and drifting icy atmosphere haze",
        ],
    ),
    _spec(
        "mecha_hangar_repair_bay",
        "Bipedal Mecha Hangar Maintenance Bay",
        "A high-tech industrial robotics hangar floor marked with yellow hazard chevrons, holding a standing angular armored bipedal mech framed by a multi-tier service scaffold gantry and overhead bay floodlights",
        [
            "ribbed dark-steel hangar deck plate on y=0 painted with crisp yellow safety exclusion stripes around the central footpad zone",
            "upright stylized geometric bipedal armored mecha robot built from articulated foot blocks, reverse-jointed leg struts, broad hexagonal torso cockpit, shoulder pauldrons, and twin manipulator arms",
            "two-tier yellow-and-gunmetal tubular service scaffolding gantries flanking both sides of the mech with catwalk railings and climb ladders",
            "hinged chest cockpit hatch and two tall corner diagnostic telemetry consoles standing at the front bay corners",
        ],
        [
            "Hangar floor plate, both wide mechanical feet of the bipedal mech, both side service scaffold gantries, and twin front diagnostic consoles rest solidly on y=0",
            "Mech legs, hip pelvis, armored torso, shoulder joints, and articulated arms stack continuously with zero detached floating limbs",
            "Left and right service scaffold gantries mirror symmetrically outside the mech's shoulders with clean maintenance clearance and zero clipping",
        ],
        "Dramatic industrial sci-fi hangar lighting pairing cool steel-blue overhead skylights with warm amber gantry spotlights and a glowing cyan mech visor",
        [
            "ui.addSlider('Mech Arm Raise', -30, 85, 15, 5, fn) raising both articulated mecha arms smoothly at the shoulder pivots clear of the side gantries",
            "ui.addToggle('Cockpit Hatch & Visor', true, fn) opening the hinged armored chest cockpit hatch and energizing the glowing cyan optical sensor visor",
        ],
    ),
    _spec(
        "solar_sail_cruiser",
        "Photonic Solar Sail Deep-Space Cruiser",
        "An ultra-light deep-space photonic sailcraft suspended in starry space, consisting of a slender white carbon-truss spacecraft spine unfurling four giant taut iridescent gold-silver triangular reflective foil sails around radial tension booms",
        [
            "slender segmented white-and-gold cylindrical payload bus and central rear lattice spacecraft spine",
            "four long symmetrical diagonal carbon-fiber deployment booms radiating from the central hub ring at exact 90-degree intervals",
            "four giant taut ultra-thin iridescent metallic gold-silver triangular solar sail sheets stretched cleanly between adjacent radial booms",
            "forward optical navigation gimbal sphere and four miniature glowing cyan attitude-trim emitter pods at the boom tips",
        ],
        [
            "Entire solar sail spacecraft floats cleanly in deep starfield space centered around (0, 2.2, 0) tagged userData.floating = true",
            "All four diagonal tension booms project at exact 90-degree symmetry from the central hub sleeve with zero misalignment",
            "Each triangular reflective sail sheet anchors its vertices cleanly along the inner hub and outer boom tips without tearing or clipping the payload bus",
        ],
        "Radiant deep-space solar glint casting dazzling metallic gold-and-iridescent specular reflections across the giant taut sail facets against crisp dark space",
        [
            "ui.addSlider('Sail Furl / Unfurl', 15, 100, 100, 5, fn) folding or fully unfurling all four diagonal tension booms and giant reflective foil sails simultaneously",
            "ui.addSlider('Sun Incidence Angle', 0, 360, 45, 10, fn) sweeping bright directional solar light across the metallic sails to showcase vivid specular glints",
        ],
    ),
    _spec(
        "fusion_tokamak_reactor",
        "Toroidal Fusion Tokamak Reactor Core",
        "A futuristic clean-energy magnetic-confinement fusion reactor standing inside a circular concrete-and-steel containment pit, wrapping twelve radial copper-colored D-shaped superconducting magnet coils around a glowing magenta-cyan plasma torus",
        [
            "circular dark-steel reactor containment floor on y=0 encircled by a low hazard-striped perimeter curb",
            "twelve identical vertical D-shaped brushed-copper superconducting toroidal magnet coils arranged at exact 30-degree radial symmetry",
            "central fluted cylindrical titanium solenoid column ringed by upper and lower circular poloidal field magnet bands",
            "luminous translucent magenta-and-cyan glowing toroidal plasma core suspended cleanly inside the hollow magnet coil ring",
        ],
        [
            "Containment floor, central vertical solenoid column, and lower support pedestals of all twelve D-shaped magnet coils sit squarely on y=0",
            "All twelve radial magnet coils align at exact 30-degree intervals around (0, y, 0) forming a clean uniform ring tunnel",
            "Glowing toroidal plasma core centers strictly coaxial inside the hollow magnet coil tunnel with clean clearance from all copper walls and is tagged userData.floating = true",
        ],
        "Electric high-tech laboratory ambiance bathed in vibrant violet-magenta and cyan plasma core radiance reflecting crisply off brushed copper coils",
        [
            "ui.addSlider('Plasma Ignition Power', 0.1, 2.5, 1.4, 0.1, fn) energizing the glowing toroidal plasma core from faint violet standby to brilliant cyan-magenta fusion burn",
            "ui.addToggle('Cutaway Coil Inspection', false, fn) hiding the front three copper magnet coils cleanly to expose an unobstructed view of the glowing plasma ring",
        ],
    ),
    _spec(
        "alien_bioluminescent_reef_pod",
        "Alien Ocean Exoplanet Research Buoy",
        "An aquatic exoplanet research diorama featuring a sleek white-and-amber segmented deep-sea ocean buoy station tethered above glowing alien cyan-violet seabed crystal coral spires with an illuminated lower panoramic observation dome",
        [
            "sculpted dark abyssal alien seabed pad on y=0 sprouting six luminous curved bioluminescent teal-and-violet alien reef spires",
            "sleek octagonal white-and-amber buoyant ocean research buoy floating cleanly on a translucent dark indigo ocean surface",
            "recessed transparent lower hemispherical observation dome projecting beneath the buoy belly to view the glowing alien reef below",
            "two taut mooring anchor cables linking the buoy base cleanly down to concrete seabed anchor weights plus a rooftop spinning radar vane",
        ],
        [
            "Alien seabed pad, luminous reef spires, and twin mooring anchor blocks ground solidly on y=0",
            "Buoy research hull rests cleanly centered along the elevated ocean surface plane with its lower glass observation dome projecting safely clear above the seabed spires",
            "Both mooring cables connect tautly from the buoy underside cleats straight down to the seabed anchor weights",
        ],
        "Mystical alien oceanic twilight combining glowing abyssal cyan-magenta seabed reef light shining up through dark translucent water with warm amber buoy deck lamps",
        [
            "ui.addSlider('Ocean Surface Opacity', 0.15, 0.8, 0.35, 0.05, fn) tuning translucent sea-surface clarity to inspect the glowing submerged alien reef and lower glass dome",
            "ui.addToggle('Subsea Floodlights', true, fn) switching bright downward searchlight cones mounted under the buoy perimeter onto the alien reef spires",
        ],
    ),
    _spec(
        "hover_cargo_skiff_dock",
        "Anti-Gravity Hover Skiff Loading Pad",
        "A busy sci-fi outpost freight transfer pad featuring an elevated beveled concrete-and-steel landing deck with glowing blue guide chevrons, an angular twin-thruster cargo hover-skiff hovering cleanly above the deck, and stacked modular cargo canisters",
        [
            "elevated chamfered steel-and-concrete freight landing pad resting on y=0 inlaid with glowing cyan directional landing chevrons and edge bollards",
            "angular industrial orange-and-grey anti-gravity hover cargo skiff equipped with four glowing cyan underside repulsor vents, front cockpit canopy, and flat rear cargo bed",
            "three modular hexagonal grey-and-yellow supply cargo canisters stacked neatly on the skiff bed and beside a side dockside transfer rack",
            "two hinged corner blast-deflector louvers framing the rear edge of the landing pad",
        ],
        [
            "Freight landing pad, perimeter edge bollards, rear blast deflectors, and dockside cargo rack sit squarely on y=0",
            "Hover cargo skiff floats steadily level at y=0.75m centered cleanly over the glowing deck guide chevrons and is tagged userData.floating = true",
            "Modular cargo canisters sit flush atop the skiff cargo bed and dockside rack with zero interpenetration",
        ],
        "Crisp twilight spaceport dock atmosphere contrasting vibrant cyan underside repulsor glow against safety-orange skiff armor and warm amber corner beacons",
        [
            "ui.addSlider('Repulsor Hover Height', 0.2, 1.8, 0.75, 0.05, fn) levitating the hover cargo skiff smoothly up and down while scaling cyan repulsor under-glow",
            "ui.addToggle('Loading Ramp & Beacons', true, fn) lowering the skiff's rear hydraulic cargo tailgate ramp and flashing deck approach chevrons",
        ],
    ),
    _spec(
        "orbital_mirror_array",
        "Space Solar Power Mirror Collector",
        "An ambitious space-based solar power concentrator satellite consisting of a central white microwave-transmitter spire surrounded by twelve hinged golden hexagonal heliostat reflector petals arranged in a radiant blossom rosette",
        [
            "central brushed-titanium hexagonal spacecraft core carrying a forward spherical microwave transmitter dish and glowing emerald status rings",
            "six inner and six outer articulated hexagonal mirror-gold heliostat reflector petals anchored onto radial lattice deployment trusses",
            "rear tubular cooling radiator boom projecting cleanly behind the core opposite the transmitter spire",
            "fine golden focal light-guide struts converging cleanly onto the central thermal receiver sphere",
        ],
        [
            "Entire space solar concentrator array floats cleanly in starry space centered around (0, 2.2, 0) tagged userData.floating = true",
            "All twelve hexagonal golden mirror petals arrange in strict 60-degree symmetrical inner and outer rings with clean hinge gaps and zero petal overlap",
            "Central thermal receiver sphere and rear radiator boom align strictly collinear along the spacecraft symmetry axis",
        ],
        "Brilliant orbital solar illumination igniting mirror-like metallic gold reflections across all twelve angled hexagonal petals against deep pitch-black starfield space",
        [
            "ui.addSlider('Mirror Petal Focus', -20, 45, 18, 3, fn) tilting all twelve hinged golden hexagonal mirror petals synchronously inward or flat outward",
            "ui.addToggle('Energy Beam Relay', true, fn) activating a glowing translucent emerald-gold energy relay beam projecting forward from the central transmitter dish",
        ],
    ),
    _spec(
        "starship_bridge_holotable",
        "Starship Command Bridge Holotable",
        "A sleek sci-fi starship command deck diorama built on a two-step circular dark-titanium bridge floor, centered on an illuminated octagonal tactical holotable projecting a floating translucent 3D star-sector hologram flanked by twin curved helm consoles",
        [
            "two-step circular dark-titanium starship command deck resting solidly on y=0 ringed with glowing cyan floor trim strips",
            "central octagonal metallic tactical holotable crowned with an illuminated emitter lens bezel",
            "floating translucent holographic cyan-and-amber 3D star-sector projection hovering cleanly above the table lens (miniature glowing star, ringed orbit tracks, and tactical fleet markers)",
            "two symmetric curved brushed-alloy command helm consoles with glowing angled holographic display panes and sculpted captain's pedestal chair",
        ],
        [
            "Stepped circular command deck, central holotable pedestal, both curved helm consoles, and captain's chair base sit firmly on y=0",
            "Twin helm consoles mirror cleanly in left-right symmetry framing the front arc of the central holotable with wide walkway clearance",
            "Floating holographic star-sector projection hovers centered cleanly above the table emitter lens and is tagged userData.floating = true",
        ],
        "Atmospheric sleek starship command bridge twilight dominated by luminous cyan holographic glow, subtle amber alert trim, and crisp polished titanium speculars",
        [
            "ui.addSlider('Hologram Zoom & Spin', 0.5, 1.6, 1.0, 0.05, fn) scaling and rotating the translucent 3D star-sector hologram smoothly above the tactical table",
            "ui.addToggle('Red Alert Bridge', false, fn) shifting bridge trim lights, console panes, and ambient accents from tactical cyan to dramatic crimson red-alert",
        ],
    ),
    # --- Val (3) ---
    _spec(
        "dyson_swarm_node",
        "Dyson Swarm Stellar Collector Node",
        "A breathtaking megastructure scale model suspended in starry cosmos, featuring a blazing incandescent white-gold miniature star orbited by three tilted concentric gyroscope-like collector rings studded with angled hexagonal photovoltaic sails",
        [
            "blazing incandescent golden-white central miniature star sphere encircled by a subtle glowing translucent solar corona shell",
            "three nested concentric counter-tilted titanium Dyson collector rings at distinct orbital radii",
            "eighteen angled hexagonal metallic dark-gold stellar collector panels mounted neatly around the three concentric orbital rings",
            "four radial beaming collector beacon nodes glowing cool cyan along the outermost ring perimeter",
        ],
        [
            "Central star and all three nested concentric Dyson rings float centered around (0, 2.3, 0) in deep space tagged userData.floating = true",
            "Each concentric collector ring sits at a strictly larger radius than the inner ring so counter-tilted rings never intersect or clip one another",
            "All eighteen hexagonal collector panels orient neatly facing inward toward the central star along uniform angular intervals",
        ],
        "High-drama cosmic illumination radiated outward from the blazing golden central star casting crisp metallic rim highlights across dark titanium rings",
        [
            "ui.addSlider('Swarm Ring Phase', 0, 360, 40, 10, fn) counter-rotating all three nested collector rings smoothly around distinct orbital inclinations",
            "ui.addSlider('Stellar Flare Output', 0.5, 2.5, 1.3, 0.1, fn) modulating central star brightness, corona radius, and golden light radiance",
        ],
    ),
    _spec(
        "zero_g_centrifuge_deck",
        "Zero-G Research Centrifuge Module",
        "A hard-sci-fi modular deep-space science vessel featuring a long white-and-grey structural truss axial spine carrying two counter-rotating ribbed cylindrical artificial-gravity centrifuge drums linked by illuminated docking collars",
        [
            "longitudinal white-and-gunmetal axial docking spine with forward cupola nose cone and rear dual ion thruster bells",
            "two segmented counter-rotating ribbed cylindrical artificial-gravity laboratory drums mounted coaxially along the central spine via spoked collar bearings",
            "four narrow rectangular radiator heat-rejection panels projecting symmetrically from the stationary rear propulsion bus",
            "rows of tiny illuminated warm-white habitat porthole strips wrapping cleanly around both centrifuge drum hulls",
        ],
        [
            "Entire orbital centrifuge spacecraft floats cleanly in deep space centered around (0, 2.2, 0) tagged userData.floating = true",
            "Both cylindrical centrifuge drums center strictly coaxially on the main spine separated cleanly by a stationary central docking node with zero overlap",
            "Rear cooling radiator panels align symmetrically at 90-degree intervals clear of the rotating centrifuge drums",
        ],
        "Clean cinematic hard-sci-fi orbital lighting pairing crisp white solar key illumination with cool blue axial glow and warm habitat porthole accents",
        [
            "ui.addSlider('Counter-Spin Phase', 0, 360, 30, 10, fn) rotating the forward and aft centrifuge drums in exact opposite directions immediately",
            "ui.addToggle('Ion Drive Cruise', true, fn) igniting glowing pale-cyan exhaust cones at the rear thruster bells and pulsing navigation strobes",
        ],
    ),
    _spec(
        "orbital_drop_pod_crater",
        "Impacted Orbital Drop Pod Site",
        "A dramatic planetary touchdown diorama showing a scorched concentric basalt impact crater cradling a tilted faceted white-and-charcoal armored orbital drop capsule whose four triangular petal heat-shield doors have popped open beside a glowing distress beacon",
        [
            "sculpted dark alien basalt terrain pad on y=0 indented with a raised rimmed circular impact crater and radiating scorched ejecta streaks",
            "tilted hexagonal faceted white-and-gunmetal armored orbital drop capsule nested solidly inside the central crater bowl with charred lower ablative heat shield",
            "four hinged triangular armored recovery petal doors arrayed symmetrically around the upper capsule shoulder, opening outward cleanly",
            "deployable telescopic rooftop radio mast topped with a pulsing crimson emergency locator beacon and scattered scorched rock fragments",
        ],
        [
            "Alien terrain pad and crater ejecta boulders sit solidly on y=0 with the tilted drop capsule base embedded securely inside the central crater depression",
            "All four hinged petal doors attach cleanly along the capsule's four side hinge brackets opening outward without clipping the crater rim",
            "Telescopic beacon mast extends straight out along the capsule's tilted local top axis cleanly",
        ],
        "Atmospheric dusty alien twilight contrasting cool slate-violet sky glow against charred dark basalt, warm lingering crater embers, and pulsing crimson locator light",
        [
            "ui.addSlider('Petal Doors Open', 0, 95, 65, 5, fn) swinging all four hinged armored drop-pod petal doors cleanly open or shut in unison",
            "ui.addToggle('Distress Beacon Pulse', true, fn) toggling the bright pulsing crimson locator strobe and warm glowing scorched crater embers",
        ],
    ),
    # --- Test (5 — STRICT ZERO OVERLAP WITH TRAIN/VAL!) ---
    _spec(
        "space_elevator_anchor_terminal",
        "Equatorial Space Elevator Anchor Terminal",
        "A monumental near-future equatorial space elevator terminus anchored on a stepped armored sea-platform plinth, featuring four inclined electromagnetic tension buttress pylons clamping a taut luminous carbon-nanotube orbital tether rising straight skyward while an articulated laser-powered climber carriage ascends the ribbon",
        [
            "broad octagonal stepped concrete-and-titanium equatorial marine anchor baseplate resting cleanly on dark reflective ocean water at y=0",
            "four massive inward-leaning armored steel electromagnetic clamp buttress arches arranged at exact 90-degree symmetry around a central illuminated tether well",
            "taut flat vertical glowing pearlescent-cyan carbon-nanotube orbital tether ribbon rising strictly vertically along (0, y, 0) cleanly above the upper scene frame",
            "articulated boxy white-and-gold orbital elevator climber carriage equipped with twin opposing circular photovoltaic receiver wings gripping the vertical tether via roller clamps",
            "four ground-level tilted emerald laser-power beaming emitter turrets mounted cleanly on the outer octagonal deck corners aimed upward at the climber wings",
        ],
        [
            "Ocean plane, octagonal anchor terminal plinth, all four inclined clamp buttresses, and four corner laser-beaming turrets sit firmly on y=0 in strict 90-degree radial symmetry",
            "Vertical carbon-nanotube tether ribbon rises strictly collinear along the Y axis centered cleanly inside the four upper clamp jaws with zero horizontal drift",
            "Climber carriage roller wheels hug both opposite faces of the vertical tether ribbon cleanly, while its photovoltaic wings clear all four buttress arches cleanly",
            "All four corner laser power emitters aim accurately upward toward the climber carriage's underside receiver discs",
        ],
        "Crisp equatorial sci-fi blue-hour twilight highlighting gleaming white-titanium buttress steel, luminous cyan tether sheen, and vivid emerald upward power-beaming rays",
        [
            "ui.addSlider('Climber Altitude', 1.6, 5.2, 3.0, 0.1, fn) elevating or lowering the orbital climber carriage smoothly along the vertical tether while tracking all four corner laser emitter angles",
            "ui.addToggle('Power Beaming Lasers', true, fn) toggling four translucent emerald laser energy beams linking the corner turrets cleanly up to the climber receiver wings",
            "ui.addToggle('Night Maritime Lights', false, fn) shifting equatorial sky to starry midnight and illuminating terminal runway lights and tether warning strobes",
        ],
    ),
    _spec(
        "railgun_orbital_defense_turret",
        "Twin-Barrel Electromagnetic Railgun Turret",
        "A heavy planetary defense installation anchored on a sloped octagonal reinforced-concrete bunker casemate, carrying a motorized rotating armored turret housing twin long parallel copper-coiled electromagnetic accelerator rails, glowing blue capacitor banks, and heavy recoil dampeners",
        [
            "sloped octagonal reinforced-concrete bunker foundation casemate on y=0 fitted with recessed blast bulkhead vents and perimeter steel catwalk rail",
            "low-profile rotating chamfered gunmetal armored turret housing seated cleanly atop a geared steel azimuth bearing ring",
            "twin long strictly parallel dual-rail electromagnetic accelerator barrels lined with evenly spaced exposed copper induction coils and glowing cyan plasma busbars",
            "four angled side high-voltage capacitor bank cylinders and twin hydraulic barrel elevation cylinders flanking the gun breech symmetrically",
        ],
        [
            "Octagonal concrete bunker casemate sits firmly on y=0 while the geared azimuth ring and armored turret sit centered coaxially on the bunker roof deck",
            "Twin electromagnetic accelerator rail barrels align strictly parallel in left-right symmetry, pivoting together cleanly around a single horizontal trunnion axle",
            "Exposed copper induction coils wrap evenly along both parallel rails with crisp air-gap spacing between upper and lower conductors and zero clipping into the turret armor",
            "Rear counterweight capacitor housings balance symmetrically across the turret tail clear of the perimeter bunker catwalk rail",
        ],
        "Dramatic stormy highland twilight contrasting stark matte-titanium gun armor and warm exposed copper coils against piercing electric-cyan capacitor charge glow",
        [
            "ui.addSlider('Turret Azimuth', -135, 135, 25, 5, fn) slewing the entire armored railgun turret smoothly on its geared bunker bearing ring",
            "ui.addSlider('Barrel Elevation', 5, 65, 28, 3, fn) pitching both parallel electromagnetic accelerator barrels smoothly upward along their trunnion axis",
            "ui.addSlider('Capacitor Charge', 0, 100, 75, 5, fn) sequentially lighting the cyan rail induction coils and charging a luminous muzzle plasma arc at the barrel tips",
        ],
    ),
    _spec(
        "ion_drive_propulsion_testbay",
        "Ion-Drive Thruster Static Test Stand",
        "A gritty aerospace propulsion testing chamber anchored on a ribbed concrete test pad, featuring a heavy triangulated yellow-steel thrust-measurement cradle holding a multi-ring gridded xenon Hall-effect ion thruster assembly firing a glowing electric-blue plasma exhaust plume toward a curved slatted steel blast deflector",
        [
            "ribbed dark-concrete propulsion test-cell floor on y=0 flanked by yellow hazard exclusion curbs and floor cable trays",
            "heavy triangulated industrial steel thrust-load test frame anchored solidly on y=0 cradling a cylindrical titanium-and-copper gridded xenon ion thruster engine",
            "concentric multi-ring perforated molybdenum accelerator grid face at the rear thruster nozzle emitting a sculpted multi-layered translucent electric-blue plasma plume cone",
            "curved vertical louvered dark-steel exhaust blast deflector wall anchored cleanly behind the thruster nozzle plus two upright silver xenon propellant feed cylinders linked by braided copper lines",
        ],
        [
            "Test-cell floor slab, steel thrust-measurement cradle legs, upright xenon feed tanks, and curved rear blast deflector wall stand solidly on y=0",
            "Cylindrical ion thruster mounts strictly horizontal along the central Z axis inside the cradle clamping rings facing squarely into the curved rear deflector wall",
            "Multi-layered translucent blue plasma exhaust plume emerges strictly coaxial from the perforated rear thruster grid stopping cleanly short of penetrating through the blast deflector",
            "Upright xenon propellant cylinders sit safely offset to one side linked via clean horizontal copper feed pipes into the thruster manifold",
        ],
        "Moody dark aerospace test-bunker illumination dominated by intense luminous electric-blue xenon ion plume glow reflecting off wet-look concrete and brushed steel",
        [
            "ui.addSlider('Xenon Throttle', 0, 100, 80, 5, fn) throttling the translucent electric-blue ion plasma plume length, brightness, and perforated grid glow dynamically",
            "ui.addToggle('Test Cell Overhead Lights', false, fn) switching between dark plume-diagnostic mode and bright white maintenance bay floodlights",
            "ui.addToggle('Grid Thermal Glow', true, fn) heating the concentric thruster accelerator rings with subtle realistic warm orange-cyan ion glow",
        ],
    ),
    _spec(
        "venusian_aerostat_mooring_mast",
        "Stratospheric Aerostat Mooring Mast",
        "A buoyant cloud-city scientific research outpost showcasing a sleek silver-and-amber ribbed lenticular-blimp stratospheric aerostat moored nose-first to a tall latticed steel sky-mooring mast rising out of a circular floating cloud-deck gantry pad",
        [
            "circular perforated alloy high-altitude docking platform ringed by safety stanchions and soft translucent stratospheric mist banks around y=0",
            "tall tapered steel-lattice mooring mast tower anchored cleanly to one side of the platform crowned with a glowing circular electromagnetic nose-docking collar",
            "sleek silver-and-amber segmented lenticular-ovoid buoyant gas-envelope aerostat craft fitted with tail stabilizing fins and an underslung glazed scientific gondola cabin",
            "twin pivoting side ducted-fan propulsion nacelles mounted symmetrically on horizontal outrigger pylons beneath the buoyant envelope",
        ],
        [
            "Circular high-altitude platform and tapered lattice mooring mast footing sit firmly on y=0",
            "Buoyant aerostat envelope aligns nose-first cleanly into the upper lattice mast docking collar (hovering cleanly above the platform deck and tagged userData.floating = true)",
            "Underslung glazed gondola cabin attaches squarely along the lower aerostat keel directly between the symmetric left and right ducted-fan outrigger pylons",
            "Tail stabilizing fins mirror symmetrically around the tapered aft hull with zero intersection against the mooring mast",
        ],
        "Luminous amber-gold stratospheric sunset glowing across pearlescent cloud mist below while cool brushed silver envelope ribs catch crisp high-altitude light",
        [
            "ui.addSlider('Aerostat Mooring Yaw', -55, 55, 18, 5, fn) pivoting the moored buoyant aerostat smoothly around the upper lattice mast docking collar as if weathervaning in upper winds",
            "ui.addSlider('Thruster Vector Pitch', -45, 90, 0, 5, fn) tilting both symmetric side ducted-fan nacelles smoothly from forward cruise to vertical hover thrust",
            "ui.addToggle('Gondola & Mast Beacons', true, fn) illuminating warm amber scientific cabin windows and pulsing red mast aviation warning lamps",
        ],
    ),
    _spec(
        "autonomous_drone_hive_spire",
        "Autonomous Recon Drone Hive Spire",
        "A futuristic hexagonal honeycomb-modular autonomous reconnaissance drone tower rising from a raised hexagonal landing plaza, housing six recessed lit hexagonal docking bays with four sleek geometric quad-rotor recon drones parked cleanly on skids inside bays and two launched drones hovering cleanly outside",
        [
            "stepped dark-titanium hexagonal base plaza on y=0 ringed by recessed cyan approach strip lights",
            "two-tier hexagonal matte-white-and-gunmetal modular drone hive spire containing six deep beveled hexagonal docking alcoves arranged radially and topped by a rotating optical lidar dome",
            "four compact stylized geometric quad-rotor reconnaissance drones with twin landing skids parked cleanly inside four open honeycomb docking bays",
            "two active deployed recon drones hovering cleanly outside the hive spire with spinning cyan rotor halos and downward scanning cones",
        ],
        [
            "Hexagonal base plaza and modular hive spire foundation sit squarely on y=0 in clean 60-degree radial symmetry",
            "All four parked drones sit flush on their twin skids atop the horizontal lower floors of their respective hexagonal docking alcoves with zero wall clipping",
            "Both active launched drones hover cleanly outside the spire perimeter clear of the tower walls and are explicitly tagged userData.floating = true",
            "Rooftop lidar dome centers cleanly atop the upper hexagonal hive cap along (0, y, 0)",
        ],
        "Crisp clean futuristic dusk lighting pairing matte ceramic-white modular surfaces and gunmetal recesses with vibrant cyan drone rotor halos and emerald bay status LEDs",
        [
            "ui.addSlider('Swarm Deploy Radius', 0.0, 2.2, 1.1, 0.1, fn) smoothly flying the two active recon drones outward from their open bays along radial launch paths",
            "ui.addToggle('Lidar Scan Cones', true, fn) toggling translucent cyan optical terrain-scanning cones beneath both hovering drones and sweeping the rooftop lidar turret",
            "ui.addToggle('Bay Launch Alert', false, fn) shifting honeycomb bay rim LEDs from calm emerald standby to vivid amber active-launch illumination",
        ],
    ),
]


# ===========================================================================
# DOMAIN 6: INTERACTIVE_TOYS (22 train, 3 val, 5 test = 30)
# ===========================================================================
INTERACTIVE_TOYS_SPECS: list[dict[str, Any]] = [
    # --- Train (22) ---
    _spec(
        "newtons_cradle_desk",
        "Polished Chrome Newton's Cradle",
        "A precision executive physics desktop sculpture featuring a beveled walnut plinth supporting twin parallel polished chrome U-arch rails that suspend five mirror-finish steel spheres on crisp V-shaped suspension wires",
        [
            "chamfered dark-walnut rectangular desktop base plinth resting cleanly on y=0 with inlaid brass nameplate",
            "two strictly parallel curved tubular polished-chrome U-arch frame rails bolted symmetrically along the long edges of the walnut plinth",
            "five identical mirror-chrome steel spheres hung side-by-side at exact tangent spacing along the central X axis",
            "ten taut slender steel suspension cables forming crisp V-triangles linking each sphere crown collar up to paired eyelet pins on both upper chrome rails",
        ],
        [
            "Walnut plinth sits flat on y=0 with all four vertical chrome arch leg sockets anchored flush atop the plinth corners in strict bilateral symmetry",
            "At rest angle 0, all five chrome spheres align collinear horizontally at equal height above the walnut plinth with zero overlap and zero air gap between tangent neighbors",
            "Every suspension wire starts cleanly at its upper chrome rail eyelet and terminates directly on its sphere's top eyelet lug, swinging rigidly with any deflected sphere",
        ],
        "Crisp bright product-photography studio lighting showcasing gleaming mirror-chrome reflections, rich oiled walnut warmth, and soft tabletop contact shadows",
        [
            "ui.addSlider('Swing Amplitude', 0, 55, 32, 3, fn) deflecting the outer end chrome sphere(s) along a true circular pendulum arc and updating V-suspension wires immediately",
            "ui.addToggle('Auto Swing Physics', true, fn) toggling smooth elastic momentum-transfer swinging animation across the five spheres",
        ],
    ),
    _spec(
        "pendulum_wave_array",
        "Harmonic Pendulum Wave Array",
        "A mesmerizing physics demonstration gantry featuring a natural beechwood twin-A-frame overhead beam suspending twelve progressively shorter V-strung vibrant rainbow-colored metallic pendulum bobs that create traveling sine waves",
        [
            "two splayed solid beechwood A-frame end leg supports linked by lower stabilizer bars resting cleanly on y=0",
            "long overhead horizontal hardwood crossbeam inlaid with twelve evenly spaced brass suspension eyelet pairs",
            "twelve glossy metallic pendulum spheres colored in a smooth spectral rainbow gradient hung on progressively shorter V-cables along the Z axis",
            "low engraved walnut alignment base tray sitting directly beneath the swing corridor",
        ],
        [
            "Both hardwood A-frame leg pairs and the low alignment tray sit solidly on y=0 in clean symmetry",
            "Overhead beam bridges squarely atop both A-frame apexes with all twelve pendulum attachment pairs evenly spaced along the beam",
            "Pendulum lengths taper monotonically from longest at the back to shortest at the front, keeping even the longest bob safely above the base tray",
        ],
        "Clean bright gallery daylight highlighting glossy spectral rainbow metallic spheres, warm natural beechwood grain, and crisp moving floor shadow arcs",
        [
            "ui.addSlider('Wave Phase Time', 0.0, 12.0, 2.5, 0.2, fn) scrubbing all twelve pendulums instantly to distinct harmonic phase angles showing standing and traveling waves",
            "ui.addToggle('Live Wave Motion', true, fn) toggling smooth continuous multi-frequency harmonic pendulum oscillation",
        ],
    ),
    _spec(
        "vintage_park_carousel",
        "Vintage Fairground Carousel",
        "A joyful miniature painted wooden fairground carousel standing on a stepped octagonal platform beneath a red-and-cream striped conical canopy roof, with six stylized geometric painted carousel steeds bobbing along vertical brass poles",
        [
            "two-step painted octagonal carousel platform with scalloped crimson skirt molding resting cleanly on y=0",
            "fluted gilded central mirror column supporting a striped red-and-cream sixteen-panel conical circus canopy with golden finial spire and perimeter bulb frieze",
            "six equidistant vertical polished brass poles anchored radially between the rotating wooden floor deck and canopy soffit",
            "six stylized colorful low-poly painted wooden carousel mounts threaded cleanly onto the brass poles in alternating high-low bobbing positions",
        ],
        [
            "Lower octagonal plinth sits flush on y=0 while the upper rotating wooden deck centers strictly on (0, y, 0)",
            "All six vertical brass poles space evenly at exact 60-degree radial intervals connecting the deck floor straight up into the underside of the striped canopy",
            "Every stylized carousel mount sits centered around its own vertical brass pole without clipping neighboring mounts or the central gilded column",
        ],
        "Warm nostalgic golden-evening fairground lighting illuminated by glowing amber canopy perimeter bulbs and sparkling brushed brass reflections",
        [
            "ui.addSlider('Carousel Rotation', 0, 360, 35, 10, fn) rotating the carousel deck, brass poles, canopy, and synchronously bobbing all six mounts up and down",
            "ui.addToggle('Fairground Bulbs', true, fn) illuminating the warm glowing string of perimeter canopy bulbs and central column uplights",
        ],
    ),
    _spec(
        "theatrical_lighting_stage",
        "Adjustable Theatrical Light Stage",
        "A sleek miniature black-box theatrical performance stage featuring a raised dark-timber proscenium floor, an overhead brushed-aluminum box-truss lighting rig, four steerable colored theatrical spotlights with volumetric cones, and a faceted white geometric centerpiece sculpture",
        [
            "raised dark-stained oak theatrical stage platform on y=0 framed by front footlight apron steps and dark matte velvet backdrop curtains",
            "four-post brushed-aluminum overhead lighting box-truss frame enclosing the stage perimeter",
            "four articulated black theatrical Fresnel spotlight fixtures hung symmetrically along the front overhead truss bar casting translucent colored light cones",
            "faceted matte-white geometric origami-like centerpiece sculpture standing centered on a round stage turntable",
        ],
        [
            "Stage platform, front entry steps, and all four overhead truss tower columns rest solidly on y=0",
            "All four theatrical spotlight cans clamp cleanly underneath the horizontal front aluminum truss beam aimed inward toward the central white sculpture",
            "Central geometric sculpture rests squarely atop the circular stage turntable clear of the rear backdrop curtain",
        ],
        "Dramatic dark theater studio lighting where vivid magenta, cyan, amber, and emerald stage spotlights mix cleanly across the faceted white center sculpture",
        [
            "ui.addSlider('Spotlight Focus Angle', -35, 35, 0, 5, fn) panning the four overhead theatrical spotlight housings and volumetric cones cleanly across the stage",
            "ui.addToggle('RGB Color Gel Mood', true, fn) toggling between vibrant multi-color theatrical gels (cyan/magenta/amber) and crisp pure-white rehearsal lighting",
        ],
    ),
    _spec(
        "wooden_block_marble_run",
        "Spiral Gravity Marble Run Track",
        "A charming handcrafted natural beechwood gravity marble-run toy constructed from tiered cylindrical timber support pillars cradling inclined grooved maple track ramps, a wide wooden funnel catch cup, and glossy colored glass marbles",
        [
            "thick bevel-edged natural maple tabletop baseboard resting squarely on y=0",
            "six graduated natural-wood cylindrical support columns of stepped heights carrying four inclined grooved timber track rails winding downward in a neat zig-zag spiral",
            "turned wooden top funnel launch cup perched atop the highest support pillar and a wooden bottom catch tray at the lowest ramp exit",
            "five glossy translucent sapphire, ruby, emerald, and amber glass marbles positioned sequentially along the inclined grooved track rails",
        ],
        [
            "Baseboard, bottom catch tray, and all six stepped cylindrical support columns ground firmly on y=0",
            "Each inclined grooved track ramp lands cleanly atop its pair of stepped column saddles with continuous downward drop from funnel to exit tray",
            "Every glossy glass marble rests tangent inside the recessed track groove without sinking through the wood or floating above the rails",
        ],
        "Warm sunny playroom daylight showcasing smooth pale-beechwood grain, crisp natural wood shadows, and sparkling colorful glass marble highlights",
        [
            "ui.addSlider('Marble Run Progress', 0, 100, 35, 5, fn) advancing all five glossy colored glass marbles smoothly along the downward zig-zag grooved track path",
            "ui.addToggle('Auto Marble Cascade', true, fn) toggling smooth continuous gravity-rolling marble motion down the wooden tracks",
        ],
    ),
    _spec(
        "colorful_ferris_wheel",
        "Tabletop Illuminated Ferris Wheel",
        "A cheerful tabletop mechanical fairground Ferris wheel supported on twin splayed white-steel A-frame legs over a circular plaza plinth, carrying twin spoked wheel rims with eight upright pastel passenger gondolas",
        [
            "circular paved pastel-grey base plinth resting cleanly on y=0 fitted with front ticket kiosk steps",
            "twin splayed white-painted steel A-frame support stanchions rising symmetrically to flank the central horizontal steel hub axle",
            "two parallel twelve-spoke circular wheel rims linked by cross-bars and adorned with glowing pastel rim star-lights",
            "eight rounded pastel-colored semi-open passenger gondola cabins suspended cleanly on horizontal pivot bars between the twin wheel rims",
        ],
        [
            "Circular base plinth and all four splayed A-frame footplates rest solidly on y=0 in clean left-right symmetry",
            "Twin circular wheel rims mount coaxially on the central horizontal axle with ample clearance above the base plinth at bottom dead center",
            "All eight pastel gondolas hang strictly upright vertically under gravity from their outer rim pivot pins at every wheel rotation angle without clipping the A-frame legs",
        ],
        "Joyful twilight carnival illumination blending soft lavender sky glow with vibrant glowing pastel wheel rim LEDs and warm gondola cabin glow",
        [
            "ui.addSlider('Wheel Rotation', 0, 360, 20, 5, fn) turning the spoked wheel rims smoothly while keeping all eight pastel passenger gondolas strictly upright",
            "ui.addToggle('Carnival Rim Lights', true, fn) illuminating the colorful rim star-lights and cozy warm passenger gondola interior lamps",
        ],
    ),
    _spec(
        "magnetic_levitation_globe",
        "Magnetic Levitation Desk Globe",
        "A sleek desktop electromagnetic levitation sculpture featuring a sweeping C-shaped brushed-aluminum and matte-black magnetic stand emitting a soft blue LED halo that suspends a tilted stylized geometric Earth globe cleanly in mid-air",
        [
            "weighted matte-black teardrop base pad resting squarely on y=0 inlaid with a glowing blue power ring button",
            "sweeping curved C-shaped brushed-aluminum magnetic suspension arm arching seamlessly from the base up over the center cavity",
            "tilted faceted oceanic-blue and emerald-continent geometric Earth globe sphere fitted with a gleaming brushed-brass equatorial ring",
            "upper and lower recessed circular cyan LED magnetic-field emitter rings tucked cleanly inside the inner jaws of the C-stand",
        ],
        [
            "Weighted desk base rests flat on y=0 with the sweeping C-arm rising continuously behind the center axis",
            "Tilted Earth globe floats cleanly suspended in the exact center of the C-stand air gap with clear equal vertical margins above and below (explicitly tagged userData.floating = true)",
            "Upper and lower cyan LED emitter rings face vertically opposite each other strictly along the central levitation axis",
        ],
        "Modern minimalist dark-desk studio lighting highlighting sleek brushed-aluminum curves, glossy blue ocean facets, and crisp cyan magnetic-field glow",
        [
            "ui.addSlider('Globe Spin & Tilt', 0, 360, 40, 10, fn) spinning the levitating faceted Earth globe smoothly around its tilted polar axis immediately",
            "ui.addToggle('Levitation Field LED', true, fn) toggling the glowing cyan magnetic gap LEDs and gently hovering or docking the globe onto the lower cradle",
        ],
    ),
    _spec(
        "kinetic_galton_board",
        "Interactive Galton Probability Board",
        "A handsome wooden-and-acrylic statistical Galton quincunx probability demonstrator propped on a sturdy walnut desk easel, displaying a triangular lattice of brass deflecting pegs above nine vertical histogram bins filled with golden steel beads forming a bell curve",
        [
            "sturdy angled walnut tabletop easel cradle base resting squarely on y=0 supporting the tilted wooden board frame",
            "rectangular beechwood display cabinet faced with a crystal-clear acrylic cover panel and top triangular bead-feeder hopper",
            "seven staggered horizontal rows of twenty-eight polished brass cylindrical deflecting pegs arranged in a crisp equilateral triangle",
            "nine parallel vertical brass slot dividers at the bottom filled to Gaussian bell-curve heights with stacked gleaming golden steel spheres",
        ],
        [
            "Walnut easel cradle rests flat on y=0 holding the wooden Galton board securely tilted at an ergonomic viewing angle",
            "All twenty-eight brass deflecting pegs anchor perpendicularly into the dark felt backboard cleanly behind the transparent front acrylic pane",
            "All nine bottom histogram bin dividers space evenly across the lower cabinet width with golden beads stacked cleanly inside each channel without poking through the acrylic",
        ],
        "Warm tactile science-museum desk lighting bringing out gleaming polished brass pegs, crisp acrylic reflections, and dark-emerald felt backdrop contrast",
        [
            "ui.addSlider('Distribution Spread', 0.4, 1.8, 1.0, 0.1, fn) reshaping the stacked golden bead column heights smoothly from narrow peak to wide bell curve",
            "ui.addButton('Drop Sample Wave', fn) animating a burst of golden spheres cascading down through the brass peg lattice into the histogram bins",
        ],
    ),
    _spec(
        "wooden_abacus_soroban",
        "Oversized Crafted Wooden Abacus",
        "A large sculptural Japanese-style wooden soroban abacus standing upright on slotted maple foot blocks, featuring a beveled hardwood frame, horizontal reckoning divider bar, and seven vertical brass rods carrying slidable crimson and cream biconical counting beads",
        [
            "two symmetrical slotted solid-maple foot blocks resting flush on y=0 supporting the upright rectangular hardwood frame",
            "mitred beveled cherrywood rectangular outer frame bisected horizontally by an engraved cream-inlaid reckoning bar",
            "seven strictly parallel vertical polished brass rods anchored evenly across the upper and lower frame rails",
            "thirty-five faceted biconical lacquered wooden beads (one crimson heaven bead above and four cream earth beads below on each rod)",
        ],
        [
            "Both slotted maple foot blocks sit squarely on y=0 holding the cherrywood frame strictly upright in bilateral symmetry",
            "All seven vertical brass rods space evenly along X with exact coaxial centers passing cleanly through every stacked biconical bead",
            "Every heaven bead and earth bead sits cleanly either against the frame border or snug against the reckoning bar with zero bead-to-bead overlap",
        ],
        "Warm sunlit craft-workshop daylight highlighting silky cherrywood bevels, lacquered crimson-and-ivory beads, and gleaming brass rod speculars",
        [
            "ui.addSlider('Display Value (0-999)', 0, 999, 427, 1, fn) sliding the crimson heaven beads and cream earth beads immediately along the brass rods to encode the exact decimal number",
            "ui.addButton('Reset Zero / Randomize', fn) snapping all counting beads cleanly between cleared zero posture and an active arithmetic pattern",
        ],
    ),
    _spec(
        "tower_of_hanoi_puzzle",
        "Lacquered Tower of Hanoi Puzzle",
        "A vibrant glossy lacquered wooden Tower of Hanoi mathematical puzzle resting on a chamfered walnut baseplate fitted with three evenly spaced vertical brass pegs holding five graduated color-coded torus disks",
        [
            "wide chamfered dark-walnut rectangular puzzle baseplate resting cleanly on y=0 with subtle felt underside pad",
            "three identical equally spaced upright brushed-brass cylindrical pegs anchored firmly along the central X axis of the baseplate",
            "five smoothly graduated thick beveled ring disks lacquered in distinct coral-red, marigold, emerald, cerulean, and plum glossy finishes",
            "engraved small brass plaque plates mounted in front of Peg A, Peg B, and Peg C",
        ],
        [
            "Walnut baseplate rests squarely on y=0 with all three vertical brass pegs rising perpendicularly at equal left, center, and right spacing",
            "Each lacquered ring disk centers coaxially around its assigned peg resting flush atop the baseplate or the wider disk directly beneath it with zero vertical floating gap",
            "Disk outer diameters strictly decrease from bottom disk 5 to top disk 1 so no disk ever collides with an adjacent peg",
        ],
        "Crisp bright tabletop studio daylight showcasing vivid glossy lacquered disk colors, rich walnut grain, and warm specular brass peg sheen",
        [
            "ui.addSlider('Solution Step (0-31)', 0, 31, 0, 1, fn) instantly placing all five graduated colored disks into their exact valid recursive Tower of Hanoi configuration for step N",
            "ui.addButton('Next Legal Move', fn) advancing the five-disk puzzle smoothly by one recursive step across the three brass pegs",
        ],
    ),
    _spec(
        "kinetic_balance_mobile",
        "Calder-Style Kinetic Balance Mobile",
        "A modernist sculptural standing balance mobile inspired by Alexander Calder, anchored on a matte-black conical steel floor tripod supporting three nested counterbalanced arched brass wire arms carrying vibrant primary-colored geometric flat paddles",
        [
            "sculptural matte-black weighted conical steel base pedestal on y=0 tapering upward to a needle pivot tip",
            "three nested curved slim brushed-brass counterbalanced horizontal cantilever arms pivoting cleanly one beneath another",
            "seven vivid primary-colored flat geometric sheet-metal paddles (crimson crescent, cobalt disk, canary triangle, matte-black teardrop, ivory fin) hanging from arm tips",
            "tiny machined brass spherical counterweights and eyelet loops articulating every balance fulcrum",
        ],
        [
            "Conical matte-black base pedestal sits firmly on y=0 with the primary brass cantilever arm resting its fulcrum cleanly on the central needle apex",
            "Each lower sub-arm hangs vertically from the tip eyelet of the arm above it with generous vertical tier clearance so rotating arms and flat paddles never collide",
            "Primary-colored geometric paddles anchor cleanly onto their wire rod ends with clear visual balance",
        ],
        "Bright airy modern-art museum gallery lighting casting crisp playful colored-silhouette shadows across a pale plaster floor",
        [
            "ui.addSlider('Airflow Breeze Twist', -120, 120, 25, 5, fn) rotating all three nested balanced brass tiers at independent harmonic angles without collisions",
            "ui.addToggle('Gentle Drift Animation', true, fn) toggling graceful slow museum-breeze kinetic rotation of the balanced tiers",
        ],
    ),
    _spec(
        "rubiks_twist_cube",
        "Articulated 3x3 Color Puzzle Cube",
        "A sharp oversized geometric 3x3x3 mechanical twist-puzzle cube cradled upright on a corner inside a sleek matte-black beveled tripod display stand, built from twenty-seven chamfered black cubelets with vivid six-color glossy tiles",
        [
            "sculptural matte-black triangular recessed desk display cradle resting squarely on y=0",
            "articulated 3x3x3 matrix of twenty-seven distinct rounded-chamfer dark-ABS cubelets aligned cleanly along a local tilted cubic grid",
            "fifty-four slightly recessed glossy sticker tiles in crisp classic white, yellow, crimson, orange, cobalt-blue, and emerald-green across all six outer cube faces",
            "subtle circular recessed acrylic tabletop mat underneath the display stand",
        ],
        [
            "Matte-black corner display stand sits flush on y=0 with the puzzle cube's lowest corner seated snugly inside the three cradle prongs without floating or sinking through the stand",
            "All twenty-seven cubelets pack cleanly into a crisp 3x3x3 grid with uniform hairline seam grooves and zero inter-cubelet clipping",
            "Rotating any slice layer pivots all nine cubelets of that slice strictly around the central cube core cleanly",
        ],
        "Crisp bright commercial studio lighting emphasizing glossy specular sticker tile bevels, deep matte-black seam contrast, and clean stand shadow",
        [
            "ui.addSlider('Top Layer Twist', -180, 180, 35, 15, fn) rotating the nine cubelets of the upper slice smoothly around the cube's local Y axis",
            "ui.addSlider('Right Layer Twist', -180, 180, 0, 15, fn) rotating the nine cubelets of the right face cleanly when top slice is aligned",
        ],
    ),
    _spec(
        "miniature_train_oval",
        "Wooden Tabletop Toy Train Oval",
        "A delightful handcrafted wooden toy train set arranged on a beveled grassy diorama tabletop board, featuring a continuous oval grooved beechwood track passing through a painted wooden hill tunnel with a colorful magnetic steam locomotive and two passenger wagons",
        [
            "beveled square tabletop grass-green diorama board resting flat on y=0 bordered by a natural maple wood trim frame",
            "continuous flat oval grooved pale-beechwood toy railway track loop sitting flush atop the board with a small red-roofed station platform",
            "arched painted wooden hillside tunnel vault spanning cleanly over the rear straight segment of the track loop plus four conical wooden toy trees",
            "cheerful colorful wooden toy locomotive (crimson boiler, yellow smokestack, blue cab) towing two linked pastel timber carriages riding cleanly along the oval track",
        ],
        [
            "Tabletop diorama board rests flat on y=0 with the grooved wooden track loop, tunnel portal feet, station platform, and toy trees seated flush atop the board surface",
            "Locomotive and both linked carriages sit squarely on the grooved oval track tangent to the curve with magnetic coupler gaps cleanly aligned",
            "Arched hill tunnel opening provides generous height and width clearance so the locomotive smokestack passes cleanly through without clipping",
        ],
        "Cheerful sunny nursery daylight highlighting satin-painted wooden toys, warm beechwood track grain, and soft playroom shadows",
        [
            "ui.addSlider('Train Loop Position', 0, 360, 40, 5, fn) driving the wooden locomotive and both coupled carriages accurately around the curved oval track loop",
            "ui.addToggle('Auto Train Loop', true, fn) toggling smooth continuous toy train laps through the arched hillside tunnel",
        ],
    ),
    _spec(
        "mechanical_music_box",
        "Open-Top Mechanical Music Box",
        "An heirloom open-lid cherrywood mechanical music box resting on four brass ball feet, revealing an exposed wind-up brass pinned melody cylinder rotating beside a graduated steel tuned comb while a stylized geometric ballerina figure pirouettes atop the interior stage deck",
        [
            "hinged polished cherrywood rectangular music box cabinet standing on four tiny brass ball feet on y=0 with its velvet-lined lid propped open at 75 degrees",
            "horizontal rotating brushed-brass melody cylinder studded with tiny raised note pins adjacent to a bolted brushed-steel graduated eighteen-tooth tuned comb",
            "side brass butterfly wind-up crank key protruding cleanly from the right cabinet wall",
            "recessed crimson-velvet mini turntable deck hosting a delicate stylized low-poly white-and-gold geometric pirouetting dancer sculpture",
        ],
        [
            "All four brass ball feet rest solidly on y=0 supporting the cherrywood music box level",
            "Hinged wooden lid attaches along the rear brass hinge knuckles opening backward cleanly without detaching or sinking below y=0",
            "Pinned brass melody cylinder and graduated steel comb tips align strictly parallel inside the recessed mechanism bay with micro-clearance and zero overlap",
        ],
        "Intimate warm antique-parlor lamplight catching dazzling metallic reflections along the pinned brass cylinder, polished steel comb, and satin cherrywood grain",
        [
            "ui.addSlider('Lid Open Angle', 0, 95, 72, 5, fn) smoothly hinging the velvet-lined cherrywood lid open or closed over the exposed brass mechanism",
            "ui.addSlider('Melody Crank Phase', 0, 360, 45, 10, fn) turning the side wind-up key, rotating the pinned brass drum, and spinning the geometric dancer simultaneously",
        ],
    ),
    _spec(
        "kaleidoscope_mirror_prism",
        "Interactive Optical Prism Table",
        "A crisp physics-optics desktop demonstration bench featuring a matte-slate optical breadboard table, a brass collimated white-light beam projector, a rotatable equilateral crystal glass dispersion prism on a graduated turntable, and an angled white projection screen displaying seven vivid spectral rainbow rays",
        [
            "matte-dark-slate desktop optics bench resting solidly on y=0 with four rubber leveling feet and engraved degree markings",
            "mounted brass-and-black cylindrical collimated white-light beam projector on an upright post emitting a crisp narrow luminous white incident beam",
            "crystal-clear beveled equilateral triangular glass dispersion prism seated cleanly atop a rotating graduated brass central turntable",
            "curved matte-white projection viewing screen standing cleanly across the exit path lit by seven diverging luminous spectral rainbow beam ribbons (red through violet)",
        ],
        [
            "Optics bench base, projector post, central prism turntable, and angled viewing screen stand rest firmly on y=0",
            "Incident white beam leaves the brass projector lens horizontally straight into the center of the triangular glass prism entry facet",
            "Seven diverging colored spectral rays emerge cleanly from the prism exit facet and terminate precisely onto the matte-white viewing screen without passing through it",
        ],
        "Dramatic dark physics-lab studio ambiance where crisp glowing white and seven-color spectral laser-like dispersion beams pop vibrantly against matte charcoal surfaces",
        [
            "ui.addSlider('Prism Rotation Angle', -35, 35, 0, 2, fn) rotating the equilateral glass prism turntable and dynamically steering the refracted spectral rainbow spread across the screen",
            "ui.addSlider('Beam Intensity', 0.2, 2.2, 1.3, 0.1, fn) intensifying the glowing incident white light ray, prism internal glow, and vivid rainbow spectrum patches",
        ],
    ),
    _spec(
        "vintage_pinball_playfield",
        "Tabletop Retro Pinball Playfield",
        "A vibrant retro arcade pinball cabinet standing on four angled chrome tubular legs with a tilted neon-trimmed playfield deck, three glowing mushroom pop bumpers, twin bottom mechanical flippers, side plunger lane, and a shiny chrome pinball sphere",
        [
            "inclined painted hardwood retro arcade pinball cabinet supported on four slightly splayed chrome legs with dark leveler feet on y=0 plus upright lit backbox scoreboard",
            "sloped glossy playfield deck ringed by metal guide rails, right-hand spring-loaded pull-plunger lane, and glowing color-coded rollover lanes",
            "three glowing translucent red-yellow-cyan mushroom pop bumpers arranged in a classic upper triangle plus twin diagonal angled slingshot bumpers",
            "two articulated cream-and-red bottom mechanical flippers framing the drain gap and a gleaming chrome steel pinball sphere",
        ],
        [
            "All four tubular chrome cabinet legs ground firmly on y=0 supporting the inclined playfield box at a classic 7-degree slope",
            "Upright scoreboard backbox bolts flush atop the rear cabinet lip with zero floating gap",
            "All three pop bumpers, slingshot rails, and twin bottom flippers seat cleanly flush on the inclined playfield plane with the chrome pinball resting tangent to the deck",
        ],
        "Electric nostalgic retro-arcade twilight combining vibrant glowing pop bumper LEDs, illuminated backbox marquee glow, and glossy chrome reflections",
        [
            "ui.addSlider('Flipper Kick', 0, 100, 20, 10, fn) snapping both articulated bottom flippers cleanly upward and launching the chrome pinball across the bumpers",
            "ui.addToggle('Arcade Neon Attract', true, fn) lighting all three glowing mushroom pop bumpers, glowing score marquee, and pulsing lane insert arrows",
        ],
    ),
    _spec(
        "domino_spiral_cascade",
        "Spiral Rainbow Domino Cascade",
        "A kinetic geometric tabletop installation arranged on a circular dark-felt game turntable where twenty-eight upright rainbow-gradient lacquered domino tiles curve smoothly outward in an Archimedean spiral ready to topple in sequence",
        [
            "wide circular bevel-edged walnut tabletop game board topped with matte charcoal-green felt resting solidly on y=0",
            "twenty-eight crisp rectangular chamfered domino tiles lacquered in a seamless rainbow color spectrum from crimson center to violet outer tail",
            "subtle brushed-brass spiral alignment guide inlay embedded flush into the felt board surface",
            "small wooden starting-marble ramp block positioned cleanly right behind the innermost starting domino",
        ],
        [
            "Circular game board sits flat on y=0 with every upright or progressively tipped domino tile resting its lower edge squarely on the felt deck surface",
            "All twenty-eight domino tiles follow a smooth non-overlapping Archimedean spiral curve tangent to the arc with uniform center-to-center spacing slightly less than tile height",
            "Wooden starting-marble ramp block seats cleanly at the spiral origin without clipping the first crimson domino",
        ],
        "Crisp overhead studio lighting emphasizing the vivid spiraling rainbow color gradient, subtle felt texture, and rhythmic cascading domino shadows",
        [
            "ui.addSlider('Cascade Progress', 0, 100, 35, 2, fn) smoothly toppling the twenty-eight rainbow domino tiles sequentially along the spiral from center to outer edge",
            "ui.addButton('Reset / Trigger Cascade', fn) instantly resetting all twenty-eight tiles upright or running a live cascading topple wave",
        ],
    ),
    _spec(
        "geared_spirograph_table",
        "Mechanical Spirograph Drawing Rig",
        "A tactile mid-century geometric spirograph drafting toy mounted on a natural maple desk board, featuring a recessed toothed outer stationary ring gear, a meshing translucent cyan planetary inner rotor gear, a brass pen stylus, and an illuminated epitrochoid rosette curve drawn on crisp white paper",
        [
            "flat beveled natural-maple drafting tabletop board resting cleanly on y=0 clamping a crisp white square drawing paper sheet with four corner brass pins",
            "fixed circular brushed-aluminum toothed outer ring gear bolted flat onto the drawing sheet",
            "smaller meshing translucent turquoise toothed planetary rotor gear with radial pen-hole slots seated cleanly inside the outer ring teeth",
            "vertical brass-and-crimson drafting pen stylus seated in an eccentric rotor hole tracing a vivid raised glowing rosette spirograph curve directly on the paper",
        ],
        [
            "Maple drafting board sits flat on y=0 with the white drawing sheet, four corner pins, and fixed outer ring gear seated flush on top",
            "Inner turquoise planetary gear meshes cleanly tangent inside the outer toothed ring with zero shaft overlap or floating gap",
            "Vertical brass pen stylus passes squarely through the active rotor hole with its ink nib touching the white paper sheet right at the live tip of the drawn geometric rosette",
        ],
        "Clean bright designer studio daylight showcasing translucent turquoise acrylic gear refraction, brushed aluminum teeth, and crisp vivid geometric ink lines",
        [
            "ui.addSlider('Gear Roll Angle', 0, 1080, 270, 15, fn) rolling the inner planetary gear accurately along the outer ring teeth while progressively drawing the epitrochoid rosette path",
            "ui.addSlider('Stylus Hole Radius', 0.3, 0.85, 0.65, 0.05, fn) moving the brass pen stylus across inner/outer rotor holes to reshape the rosette petal loop geometry",
        ],
    ),
    _spec(
        "wooden_stacking_balance_blocks",
        "Hardwood Stacking Balance Tower",
        "A suspenseful tabletop wooden stacking balance tower set on a square dark-slate felt coaster pad, built from twelve alternating criss-cross layers of three satin-finished birch and walnut precision wooden bars with select blocks pulled partway out",
        [
            "chamfered dark-slate tabletop game mat framed with brass trim resting cleanly on y=0",
            "thirty-six precision chamfered rectangular hardwood blocks in warm alternating natural-birch and honey-oak finishes stacked twelve stories high in orthogonal 3-per-tier criss-cross layers",
            "three partially slid-out test blocks cantilevered dramatically from mid-tower layers without toppling the stack",
            "three removed blocks resting stacked neatly beside the tower base on the tabletop mat",
        ],
        [
            "Tabletop game mat and the lowest three hardwood blocks sit flush on y=0 with zero underside gap",
            "Every upper three-block layer rotates exactly 90 degrees from the layer below and rests flush atop its supporting blocks with hairline bevel spacing and zero inter-block clipping",
            "Removed spare blocks rest squarely beside the main tower on the tabletop mat clear of the lower tower tiers",
        ],
        "Warm cozy living-room table daylight highlighting crisp chamfered hardwood block bevels, subtle wood-tone variations, and dramatic vertical tower shadows",
        [
            "ui.addSlider('Slide Key Block', 0, 100, 45, 5, fn) sliding the highlighted mid-tower wooden block smoothly outward along its channel axis",
            "ui.addSlider('Tower Sway Lean', -8, 8, 2, 1, fn) tilting the upper half of the stacked hardwood tower subtly to illustrate center-of-mass balance tension",
        ],
    ),
    _spec(
        "toy_rocking_seesaw_park",
        "Playground Counterbalance Seesaw",
        "A vibrant park playground physics counterbalance seesaw mounted on a speckled rubber safety-mat tile, featuring a heavy steel central A-frame fulcrum, a bold striped wooden teeter plank with twin molded seats and handlebars, and stackable color-coded balance weight cubes",
        [
            "beveled circular speckled-terracotta playground safety-mat tile resting solidly on y=0",
            "central painted cobalt-blue tubular steel A-frame fulcrum pedestal with cylindrical pivot axle bearing",
            "long graduated bright-yellow-and-white hardwood seesaw teeter beam pivoted cleanly atop the fulcrum with molded crimson end seats, steel U-handlebars, and underside rubber bumper tires",
            "four stackable color-coded numbered balance weight blocks seated on left and right plank zones to demonstrate torque equilibrium",
        ],
        [
            "Rubber safety mat, steel A-frame fulcrum baseplates, and underside impact bumper tires ground firmly on y=0 in clean symmetry",
            "Seesaw teeter beam pivots centered squarely around the horizontal steel fulcrum axle with both end seats and handlebars mirrored cleanly at opposite plank tips",
            "Balance weight blocks sit flush atop the inclined seesaw beam surface moving rigidly with beam tilt without slipping or floating",
        ],
        "Cheerful sunny park afternoon daylight showcasing vibrant primary playground paints, brushed steel handlebars, and crisp tilting ground shadows",
        [
            "ui.addSlider('Left Weight Offset', 0.3, 1.8, 1.2, 0.1, fn) sliding the left weight block outward along the beam and immediately tipping the seesaw according to net torque",
            "ui.addSlider('Seesaw Tilt Override', -22, 22, 8, 2, fn) smoothly rocking the entire teeter plank, seats, and handlebars across its fulcrum range",
        ],
    ),
    _spec(
        "musical_xylophone_marimba",
        "Rainbow Wooden Toy Xylophone",
        "A handcrafted wooden tabletop rainbow xylophone resting on four rubber-tipped oak feet, featuring a tapered trapezoidal hardwood resonator box supporting eight progressively shorter glossy rainbow-lacquered tone bars and twin ball-headed birch mallets",
        [
            "tapered trapezoidal solid-oak wooden resonator frame resting solidly on four rounded rubber feet on y=0 with felt mounting rails",
            "eight progressively shorter rectangular beveled tone bars painted in vivid octave rainbow colors (red C through violet C) secured by dual brass mounting pins each",
            "two turned natural-birch wooden percussion mallets topped with glossy coral and cobalt spherical mallet heads resting neatly beside the resonator",
            "small hinged wooden tabletop sheet-music stand propped behind the bass end holding a simplified colored-dot melody card",
        ],
        [
            "All four resonator rubber feet, resting wooden mallets, and rear mini music stand sit firmly on y=0",
            "All eight rainbow tone bars align strictly parallel across the tapered trapezoidal frame resting cleanly on the felt rails with uniform inter-bar air gaps and exact monotonic length progression",
            "Sixteen tiny brass mounting pins center cleanly over the two felt support rails passing squarely through each tone bar",
        ],
        "Warm sunny acoustic studio daylight emphasizing satin oak grain, vibrant candy-gloss rainbow tone bars, and polished brass pins",
        [
            "ui.addSlider('Active Note Strike (1-8)', 1, 8, 4, 1, fn) swinging a wooden mallet immediately down onto the selected rainbow bar while lighting and bouncing that bar cleanly",
            "ui.addButton('Play C-Major Scale', fn) animating a smooth ascending mallet strike cascade across all eight rainbow tone bars",
        ],
    ),
    _spec(
        "tabletop_foosball_arena",
        "Miniature Tabletop Foosball Arena",
        "A crisp modern tabletop wooden foosball soccer arena supported on four angled birch legs, enclosing a marked emerald turf pitch with recessed goals, four sliding chrome player rods fitted with color-coded stylized team rows, bead score counters, and a classic soccer ball",
        [
            "rectangular beechwood-and-matte-white foosball arena cabinet standing cleanly on four slightly splayed tapered legs on y=0 with recessed end goal pockets",
            "marked emerald-green pitch surface featuring crisp white center circle, halfway line, and dual penalty box markings",
            "four parallel sliding tubular chrome player rods passing through rubber-bumpered side bearings, topped with ribbed black handles and carrying crimson-vs-cobalt stylized geometric players",
            "twin end-rail abacus score-bead sliders plus a crisp white-and-black soccer sphere resting cleanly on the green pitch",
        ],
        [
            "All four splayed wooden cabinet legs rest firmly on y=0 supporting the arena box level",
            "All four chrome player rods pass coaxially through aligned opposite cabinet wall bearings strictly parallel along the X axis with players clearing the green pitch floor cleanly",
            "Soccer ball rests tangent on the green turf pitch inside the walled enclosure without clipping player feet or end goals",
        ],
        "Bright game-room overhead pendant lighting casting crisp glossy reflections along the chrome player rods and clean shadow bands across the emerald pitch",
        [
            "ui.addSlider('Red Striker Kick', -75, 75, 25, 5, fn) rotating the crimson team chrome player rods smoothly to kick the ball across the turf pitch",
            "ui.addSlider('Blue Rod Slide', -0.7, 0.7, 0.0, 0.1, fn) translating the cobalt defense and striker chrome rods laterally through their side bearings",
        ],
    ),
    # --- Val (3) ---
    _spec(
        "kinetic_wave_automaton",
        "Hand-Crank Cam Wave Automaton",
        "An exposed handcrafted wooden mechanical wave automaton built inside an open-sided walnut showcase frame, where a hand-cranked horizontal steel camshaft fitted with ten phase-shifted eccentric wooden disc cams drives ten guided vertical pushrods topped with ocean-blue wave blocks",
        [
            "open-sided mortised dark-walnut rectangular mechanical showcase box standing squarely on y=0 with an upper horizontal brass-bushed guide bridge",
            "horizontal polished steel camshaft spanning the lower box bearings carrying ten identical circular beechwood eccentric disc cams phased at 36-degree helical offsets",
            "right-side brass hand-crank lever with turned cherrywood handle attached coaxially to the protruding camshaft end",
            "ten vertical guided hardwood pushrods with flat circular follower feet resting squarely atop the ten eccentric cams and crowned above the box with sculpted ocean-teal wave crest blocks",
        ],
        [
            "Walnut showcase frame sits firmly on y=0 with the lower camshaft centered horizontally across both side frame bearings",
            "All ten vertical guided pushrods align evenly along X through the upper guide bridge holes, each bottom follower foot remaining strictly tangent to its phased eccentric cam perimeter",
            "Top sculpted ocean-blue wave blocks sit cleanly atop their pushrods forming a smooth traveling sinusoidal ocean crest above the frame with zero block-to-block clipping",
        ],
        "Warm artisan maker-studio lighting highlighting contrasting walnut frame, pale beechwood eccentric cams, gleaming brass crank, and satin teal wave blocks",
        [
            "ui.addSlider('Hand Crank Angle', 0, 360, 45, 10, fn) rotating the brass hand crank and all ten phased eccentric cams to lift and drop the ten wave blocks in a real kinematic sine wave",
            "ui.addToggle('Auto Crank Wave', true, fn) toggling smooth continuous mechanical hand-crank wave motion",
        ],
    ),
    _spec(
        "spinning_gyroscope_gimbal",
        "Brass Three-Axis Gyroscope Gimbal",
        "A precision machined brass-and-steel three-axis tabletop gyroscope mounted inside a stepped slate pedestal fork, showcasing three nested concentric graduated brass gimbal rings cradling a thick high-inertia blued-steel central flywheel rotor",
        [
            "stepped circular dark-slate weighted pedestal base resting squarely on y=0 supporting a curved U-shaped machined brass outer yoke fork",
            "three nested concentric precision-machined brushed-brass gimbal rings joined by orthogonal steel pivot trunnion pins at 90-degree axes",
            "central heavy spoked blued-steel and brass inertial flywheel rotor mounted along the innermost gimbal shaft with engraved degree scale",
            "small removable brass starter pull-handle resting cleanly beside the pedestal base",
        ],
        [
            "Circular dark-slate pedestal sits flat on y=0 with the outer brass U-fork bolted vertically centered on (0, y, 0)",
            "All three concentric brass gimbal rings share the exact same center point with strictly decreasing diameters and generous radial air clearances so rings pivot freely without intersecting",
            "Central spoked flywheel rotor centers strictly coaxially on the innermost gimbal shaft clear of the inner ring wall",
        ],
        "Sleek scientific instrument studio lighting showcasing gleaming concentric brushed brass speculars, rich blued-steel rotor contrast, and matte dark-slate base",
        [
            "ui.addSlider('Outer Gimbal Yaw', -180, 180, 25, 5, fn) rotating the outer gimbal ring cleanly around the vertical yoke pivot axis",
            "ui.addSlider('Inner Gimbal Pitch', -90, 90, 22, 5, fn) tilting the nested middle and inner gimbal rings and flywheel smoothly without clipping",
            "ui.addToggle('Flywheel Spin', true, fn) spinning the heavy blued-steel central flywheel rotor briskly around its axle",
        ],
    ),
    _spec(
        "shadow_puppet_lantern",
        "Rotating Cutout Shadow Lantern",
        "A cozy artisan rotating zoetrope-style shadow projection lantern standing on a turned mahogany turntable plinth, featuring a warm central glowing filament bulb enclosed by a rotating perforated brass-and-black cutout silhouette drum inside a larger translucent cream parchment shade",
        [
            "turned circular dark-mahogany turntable lamp base resting cleanly on y=0 fitted with a decorative brass rotary dimmer knob",
            "central upright warm glowing amber tungsten filament bulb mounted on a ceramic-and-brass socket stem along the lantern axis",
            "rotating inner cylindrical perforated matte-black silhouette drum carved with stars, crescent moons, and geometric trees suspended on a top brass finial spider",
            "outer removable translucent cream-parchment cylindrical diffuser shade framed by slim top and bottom walnut wood rings",
        ],
        [
            "Turned mahogany turntable plinth sits flat on y=0 with the central brass bulb stem, rotating silhouette drum, and outer parchment shade all strictly concentric along (0, y, 0)",
            "Inner perforated silhouette drum clears both the glowing central bulb inside and the outer translucent parchment diffuser wall outside with clean uniform radial air gaps",
            "Top brass spider cap connects cleanly to the central pivot pin with zero floating parts",
        ],
        "Cozy atmospheric dark-bedroom twilight illuminated warmly from within by the glowing amber lantern bulb projecting dramatic warm golden light and rotating cutout shadows",
        [
            "ui.addSlider('Drum Rotation', 0, 360, 40, 10, fn) turning the inner perforated geometric silhouette drum cleanly around the glowing central lamp bulb",
            "ui.addSlider('Outer Shade Opacity', 0.05, 0.85, 0.42, 0.05, fn) adjusting the translucent parchment diffuser shade clarity to inspect the inner cutout drum and glowing bulb",
        ],
    ),
    # --- Test (5 — STRICT ZERO OVERLAP WITH TRAIN/VAL!) ---
    _spec(
        "coupled_spring_mass_oscillator",
        "Coupled Harmonic Spring-Mass Rig",
        "A precision university physics tabletop coupled-oscillator bench built on a graduated brushed-aluminum rail plinth with twin heavy anodized steel end-anchor posts suspending two machined cylindrical brass-and-crimson mass sliders connected in series by three dynamic helical steel coil springs",
        [
            "graduated brushed-aluminum optical rail bench supported on four rubber leveling pads on y=0 with crisp millimeter scale markings along the front fascia",
            "two heavy symmetrical matte-black vertical steel end-anchor stanchion posts bolted cleanly at opposite ends of the aluminum rail",
            "two machined low-friction anodized sliding mass cylinders (crimson Mass 1 and cobalt Mass 2) riding coaxially above a slender central polished-steel guide rod",
            "three dynamic procedural helical metallic coil springs (left wall-to-M1, center coupling M1-to-M2, right M2-to-wall) stretching and compressing cleanly between anchor collars",
        ],
        [
            "Graduated aluminum bench rests flat on y=0 with both vertical steel end-anchor posts bolted strictly symmetrically at opposite rail ends",
            "Central horizontal guide rod spans straight between both end posts passing coaxially through both sliding mass cylinders and all three concentric helical coil springs",
            "Both cylindrical masses stay strictly separated between the end posts without ever clipping each other or the stanchions while all three helical springs attach cleanly end-to-end to their mounting collars",
            "A small horizontal phase-indicator dial flag rises cleanly atop each sliding mass so displacements are immediately readable from every quadrant",
        ],
        "Crisp bright university physics-laboratory studio lighting highlighting gleaming coiled steel spring highlights, anodized crimson and cobalt masses, and matte graduated aluminum",
        [
            "ui.addSlider('Normal Mode Phase', 0, 360, 45, 5, fn) displacing both sliding masses along their coupled harmonic trajectory and dynamically recomputing all three helical coil spring pitches immediately",
            "ui.addToggle('Anti-Phase / In-Phase', false, fn) switching instantly between symmetric in-phase oscillation and opposing anti-phase breathing normal mode",
            "ui.addToggle('Auto Oscillate', true, fn) toggling smooth continuous coupled-spring harmonic motion",
        ],
    ),
    _spec(
        "wooden_jack_in_the_box",
        "Cranked Mechanical Jack-in-the-Box",
        "A playful heirloom painted wooden mechanical Jack-in-the-Box toy featuring a bright checkered crimson-and-cream hardwood cube box with a brass side hand crank, a hinged brass-strapped top lid swung open, an expanding chrome helical coil spring, and a joyful stylized geometric jester puppet popping cleanly out of the box",
        [
            "painted crimson-and-cream harlequin-checkered solid hardwood cube box resting squarely on y=0 framed with chamfered walnut corner trim",
            "side-mounted machined brass crank handle with red wooden grip knob emerging cleanly from the right cabinet wall",
            "hinged wooden top lid trimmed with brass straps pivoted along the rear box edge swinging wide open cleanly",
            "expanding central chrome helical coil spring anchored to the inner box floor carrying a cheerful geometric stylized jester head with pleated collar ruff and three-point belled fool's cap",
        ],
        [
            "Checkered wooden cube box sits flat and solidly on y=0 with its side brass crank mounted cleanly perpendicular on the right face",
            "Hinged top lid pivots strictly around its rear brass hinge pins swinging back cleanly without detaching from the box or dipping below y=0",
            "Helical chrome coil spring anchors firmly inside the center of the open box cavity and stretches smoothly upward along (0, y, 0) supporting the geometric jester head and belled cap cleanly clear of the open lid",
        ],
        "Cheerful warm toyshop studio daylight showcasing satin painted checkered panels, gleaming chrome coil reflections, and playful geometric jester colors",
        [
            "ui.addSlider('Pop-Out Spring Lift', 0, 100, 80, 5, fn) synchronously hinging the lid open, stretching the helical chrome spring upward, and popping the jester puppet smoothly out of the box",
            "ui.addSlider('Crank Turn & Wobble', 0, 360, 40, 10, fn) turning the side brass music crank and playfully wobbling the sprung jester head",
            "ui.addButton('Snap Closed / Pop Up!', fn) toggling instantaneously between latched closed cube box and full sprung pop-out jester pose",
        ],
    ),
    _spec(
        "magnetic_ferrofluid_dish",
        "Interactive Ferrofluid Spike Dish",
        "A mesmerizing desktop science art sculpture featuring a heavy copper-wound cylindrical electromagnet pedestal with analog volt-meter dial cradling a gleaming matte-white shallow porcelain basin filled with glossy jet-black liquid ferrofluid morphing into concentric rings of crisp radial magnetic spikes",
        [
            "stepped brushed-gunmetal and wound-copper cylindrical electromagnet coil pedestal resting cleanly on y=0 with a front angled circular analog current gauge dial",
            "shallow wide curved matte-white glazed ceramic specimen dish seated securely inside the upper beveled copper retaining ring",
            "glossy mirror-black obsidian ferrofluid pool surface filling the ceramic dish dynamically sculpted with concentric radial arrays of smooth sharp conical Rosensweig magnetic spikes",
            "subtle ring of recessed cool-white rim inspection LEDs encircling the inner ceramic bevel to illuminate razor-sharp liquid-metal specular highlights",
        ],
        [
            "Electromagnet coil base and front analog meter housing sit solidly on y=0 centered strictly on (0, y, 0)",
            "Porcelain circular specimen dish rests squarely seated atop the copper coil pedestal with zero floating gap",
            "Glossy black ferrofluid pool and all concentric radial Rosensweig magnetic spikes stay strictly bounded inside the circular porcelain dish rim without spilling through the ceramic wall",
            "Analog current gauge needle aligns cleanly inside the recessed dial bezel rotating synchronously with electromagnet power",
        ],
        "Dramatic high-contrast studio macro lighting engineered to paint razor-sharp gleaming silver-white specular rims across every glossy obsidian ferrofluid spike against pure matte white ceramic",
        [
            "ui.addSlider('Magnet Current (A)', 0.0, 10.0, 6.5, 0.25, fn) dynamically growing or flattening the concentric radial ferrofluid spikes from smooth mirror pool to dramatic bristling magnetic crown while sweeping the analog dial needle",
            "ui.addSlider('Rim Light Hue', 0, 360, 200, 15, fn) rotating colorful studio rim reflection hues (ice cyan, electric gold, magenta) gleaming across the glossy black liquid-metal spikes",
            "ui.addToggle('Magnetic Pulse Mode', true, fn) toggling smooth rhythmic electromagnetic wave ripples across the concentric ferrofluid spikes",
        ],
    ),
    _spec(
        "folding_origami_tessellation",
        "Interactive Miura-Ori Folding Panel",
        "A striking kinetic mathematical origami architectural sculpture mounted on a minimalist brushed-steel display frame at y=0, showcasing a synchronized 4x4 grid of rigid dual-tone coral-and-ivory hinged parallelogram facets that fold smoothly in one degree of freedom from a flat rectangular sheet into a compact pleated accordion block",
        [
            "minimalist rectangular brushed-steel and dark-oak exhibition plinth base resting flat on y=0 with twin low rear guide rails",
            "4x4 rigid-foldable Miura-Ori mathematical origami tessellation composed of sixteen precision-hinged dual-tone (warm coral front / crisp ivory reverse) parallelogram facet panels",
            "slim contrasting matte-charcoal crease hinge ribs cleanly outlining every mountain and valley fold line across the tessellation",
            "small engraved brass degree protractor arc mounted at the front center rail indicating exact fold angle",
        ],
        [
            "Exhibition plinth base sits flat on y=0 while the lowest valley-fold edge vertices of the Miura-Ori tessellation rest cleanly flush along the tabletop rail plane",
            "All sixteen parallelogram facets obey true rigid Miura-Ori folding kinematics so adjacent facet edges stay watertight and joined seamlessly along every mountain and valley crease with zero gaps or panel interpenetration",
            "The whole folding sheet remains symmetrically centered in X and Z atop the exhibition plinth across its entire expansion range from flat to tightly pleated",
        ],
        "Crisp bright architectural model-making daylight accentuating crisp alternating sunlit and shadowed folded paper facets with subtle warm coral bounce",
        [
            "ui.addSlider('Miura Fold Angle', 5, 82, 42, 2, fn) smoothly expanding or collapsing the entire 4x4 parallelogram origami tessellation in exact rigid-body kinematics immediately",
            "ui.addToggle('Dual-Tone / Wire Creases', false, fn) highlighting mountain folds in crimson and valley folds in cobalt blue for clear geometric study",
            "ui.addButton('Flat Sheet / Accordion', fn) toggling cleanly between near-flat deployed sheet and crisp deeply folded origami accordion state",
        ],
    ),
    _spec(
        "tabletop_claw_arcade_cabinet",
        "Miniature Prize Claw Arcade Machine",
        "A charming pastel-mint-and-coral retro tabletop prize claw arcade machine standing cleanly on y=0, enclosed in four crystal-clear acrylic display panes around a heaped prize pit of glossy pastel capsule spheres, corner drop chute, dual-axis overhead steel gantry carriage, and a lowerable articulated three-prong steel grabber claw",
        [
            "pastel-mint-and-coral lower arcade cabinet plinth on y=0 fitted with front recessed prize-retrieval flap, colorful miniature arcade joystick, glowing push button, and coin slot",
            "four slim pastel corner structural pillars supporting an illuminated marquee crown canopy and four crystal-clear side viewing panes enclosing the prize chamber",
            "corner transparent acrylic prize drop chute adjacent to a colorful heaped bed of fourteen glossy pastel capsule spheres resting cleanly on the interior deck",
            "dual-axis overhead brushed-steel X/Z gantry carriage tracks suspending a coiled drop cord and articulated three-prong brushed-chrome grabber claw",
        ],
        [
            "Lower arcade cabinet plinth rests squarely on y=0 while all four corner pillars anchor cleanly between the lower deck and upper marquee canopy",
            "All fourteen glossy pastel prize capsules rest securely on the interior chamber deck outside the walled corner drop chute without poking through the transparent acrylic panes",
            "Overhead X and Z gantry bars ride cleanly inside the upper inner frame rails while the vertical drop cord and articulated three-prong claw stay strictly within the interior prize pit boundaries",
            "Front miniature joystick and push button mount cleanly onto the protruding control ledge outside the front glass",
        ],
        "Bright cheerful pastel arcade showcase lighting with warm glowing top canopy marquee LEDs catching crisp specular glints on glossy prize capsules and chrome claw prongs",
        [
            "ui.addSlider('Claw Position X', -0.9, 0.9, 0.15, 0.1, fn) sliding the overhead steel gantry bridge smoothly left and right across the interior arcade chamber",
            "ui.addSlider('Claw Drop & Grab', 0, 100, 35, 5, fn) lowering the chrome grabber claw vertically on its taut cable and closing its three articulated steel prongs cleanly",
            "ui.addToggle('Arcade Marquee Glow', true, fn) switching the glowing top marquee lights and neon interior chamber rim LEDs",
        ],
    ),
]


# ===========================================================================
# Assembly, Strict Schema / Uniqueness / Zero-Overlap Validation & Export
# ===========================================================================

DOMAIN_SPECS: dict[str, list[dict[str, Any]]] = {
    "architecture": ARCHITECTURE_SPECS,
    "indoor_diorama": INDOOR_DIORAMA_SPECS,
    "machines": MACHINES_SPECS,
    "nature": NATURE_SPECS,
    "scifi_space": SCIFI_SPACE_SPECS,
    "interactive_toys": INTERACTIVE_TOYS_SPECS,
}

_REQUIRED_KEYS = {
    "task_id",
    "split",
    "domain",
    "theme_slug",
    "title",
    "brief",
    "required_elements",
    "required_controls",
    "spatial_constraints",
}

_UI_CALL_RE = re.compile(r"\bui\.(addSlider|addToggle|addButton)\s*\(")
_SLUG_RE = re.compile(r"^[a-z][a-z0-9_]{3,60}$")

# Generic visual/material/structural modifiers allowed to recur across unrelated subjects
_GENERIC_STOPWORDS = {
    "a", "an", "and", "at", "by", "for", "from", "in", "of", "on", "the", "to", "with",
    "3d", "alpine", "ancient", "arched", "art", "automated", "bay", "bench", "box",
    "brass", "bright", "brutalist", "cabin", "cabinet", "cantilevered", "ceramic",
    "chamber", "classic", "cliff", "coastal", "color", "colorful", "concrete", "corner",
    "courtyard", "crafted", "crimson", "crystal", "curved", "cutaway", "dark", "deck",
    "deep", "desert", "desk", "dish", "display", "dock", "dome", "double", "dual",
    "dutch", "equatorial", "floor", "folding", "forest", "frame", "garden", "giant",
    "glass", "glowing", "gold", "golden", "grand", "granite", "grid", "grove", "hall",
    "hand", "harbor", "hardwood", "harmonic", "hexagonal", "hill", "hillside", "historic",
    "hollow", "house", "hydraulic", "ice", "illuminated", "indoor", "industrial",
    "interactive", "iron", "island", "kinetic", "lab", "lacquered", "lamp", "lantern",
    "large", "layered", "light", "lighting", "limestone", "little", "loft", "low",
    "magnetic", "marble", "mast", "mechanical", "medieval", "metal", "metallic",
    "miniature", "mirror", "mist", "misty", "mobile", "modern", "modernist", "modular",
    "mooring", "mossy", "mountain", "musical", "natural", "night", "nordic", "oak",
    "octagonal", "open", "optical", "orbital", "outcrop", "outpost", "oversized",
    "pad", "painted", "panel", "parabolic", "park", "pedestal", "pier", "pit", "plate",
    "platform", "plinth", "pod", "polar", "polished", "pond", "pool", "portal", "post",
    "power", "prism", "rack", "rail", "ramp", "rear", "red", "research", "retro",
    "ribbed", "ridge", "rig", "ring", "ringed", "river", "rock", "rocky", "room",
    "rotating", "round", "row", "rows", "salon", "salt", "sand", "sandstone", "scale",
    "scene", "sea", "set", "shaft", "shelf", "shell", "shop", "side", "silver", "six",
    "sky", "slate", "sliding", "small", "solar", "space", "span", "spiral", "spire",
    "split", "spring", "square", "stack", "stage", "stand", "station", "steam", "steel",
    "stepped", "stone", "stratified", "stream", "studio", "sun", "table", "tabletop",
    "tall", "terrace", "terraced", "test", "three", "tiered", "timber", "top", "tower",
    "toy", "track", "tracked", "traditional", "train", "tropical", "turntable", "twin",
    "two", "vertical", "victorian", "vintage", "wall", "water", "waterfront", "wave",
    "wheel", "white", "wind", "wood", "wooden", "woodland", "work", "workshop",
}


def _subject_tokens(text: str) -> set[str]:
    toks = re.findall(r"[a-z]+", text.lower())
    return {t for t in toks if len(t) >= 3 and t not in _GENERIC_STOPWORDS}


def build_tasks() -> dict[str, list[dict[str, Any]]]:
    """Assemble all 180 stratified task records conforming to Schema 3.5."""
    splits: dict[str, list[dict[str, Any]]] = {"train": [], "val": [], "test": []}

    for domain in DOMAINS:
        specs = DOMAIN_SPECS[domain]
        n_train, n_val, n_test = SPLIT_QUOTAS[domain]
        expected_total = n_train + n_val + n_test
        if len(specs) != expected_total:
            raise AssertionError(
                f"Domain '{domain}' has {len(specs)} specs, expected {expected_total}"
            )

        for idx, raw in enumerate(specs, start=1):
            if idx <= n_train:
                split = "train"
            elif idx <= n_train + n_val:
                split = "val"
            else:
                split = "test"

            record: dict[str, Any] = {
                "task_id": f"{domain}_{idx:03d}",
                "split": split,
                "domain": domain,
                "theme_slug": raw["theme_slug"],
                "title": raw["title"],
                "brief": raw["brief"],
                "required_elements": list(raw["required_elements"]),
                "required_controls": list(raw["required_controls"]),
                "spatial_constraints": list(raw["spatial_constraints"]),
            }
            splits[split].append(record)

    return splits


def validate_tasks(splits: dict[str, list[dict[str, Any]]]) -> dict[str, Any]:
    """Run exhaustive schema, quota, uniqueness, and zero-overlap assertions."""
    train_tasks = splits["train"]
    val_tasks = splits["val"]
    test_tasks = splits["test"]
    all_tasks = train_tasks + val_tasks + test_tasks

    # 1. Exact split counts
    assert len(train_tasks) == 135, f"Expected 135 train tasks, got {len(train_tasks)}"
    assert len(val_tasks) == 15, f"Expected 15 val tasks, got {len(val_tasks)}"
    assert len(test_tasks) == 30, f"Expected 30 test tasks, got {len(test_tasks)}"
    assert len(all_tasks) == 180, f"Expected 180 total tasks, got {len(all_tasks)}"

    # 2. Exact per-domain & per-split counts
    domain_split_counts: dict[str, Counter[str]] = defaultdict(Counter)
    for t in all_tasks:
        domain_split_counts[t["domain"]][t["split"]] += 1

    assert set(domain_split_counts.keys()) == set(DOMAINS), "Domain set mismatch"
    for d in DOMAINS:
        n_tr, n_va, n_te = SPLIT_QUOTAS[d]
        c = domain_split_counts[d]
        assert c["train"] == n_tr, f"{d} train={c['train']} != {n_tr}"
        assert c["val"] == n_va, f"{d} val={c['val']} != {n_va}"
        assert c["test"] == n_te == 5, f"{d} test={c['test']} != 5"
        assert sum(c.values()) == 30, f"{d} total={sum(c.values())} != 30"

    # 3. Uniqueness & Schema 3.5 compliance
    seen_ids: set[str] = set()
    seen_slugs: set[str] = set()
    seen_titles: set[str] = set()
    seen_briefs: set[str] = set()

    for t in all_tasks:
        assert set(t.keys()) == _REQUIRED_KEYS, f"Schema key mismatch in {t.get('task_id')}"
        tid = t["task_id"]
        slug = t["theme_slug"]
        title = t["title"]
        brief = t["brief"]

        assert tid not in seen_ids, f"Duplicate task_id: {tid}"
        assert slug not in seen_slugs, f"Duplicate theme_slug: {slug}"
        assert title.lower() not in seen_titles, f"Duplicate title: {title}"
        assert brief not in seen_briefs, f"Duplicate brief: {tid}"
        seen_ids.add(tid)
        seen_slugs.add(slug)
        seen_titles.add(title.lower())
        seen_briefs.add(brief)

        assert _SLUG_RE.match(slug), f"Invalid snake_case theme_slug: {slug}"
        assert isinstance(brief, str) and len(brief) >= 350, (
            f"Brief too short ({len(brief)} chars) for {tid}"
        )

        elems = t["required_elements"]
        ctrls = t["required_controls"]
        cons = t["spatial_constraints"]
        assert isinstance(elems, list) and 3 <= len(elems) <= 5, (
            f"{tid}: required_elements len={len(elems)} not in [3, 5]"
        )
        assert isinstance(ctrls, list) and len(ctrls) >= 2, (
            f"{tid}: required_controls len={len(ctrls)} < 2"
        )
        assert isinstance(cons, list) and len(cons) >= 2, (
            f"{tid}: spatial_constraints len={len(cons)} < 2"
        )
        for c_item in ctrls:
            assert _UI_CALL_RE.search(c_item), (
                f"{tid}: control missing ui.addSlider/addToggle/addButton call: {c_item}"
            )
        for item in elems + ctrls + cons:
            assert isinstance(item, str) and len(item.strip()) >= 15, (
                f"{tid}: overly short schema entry: {item!r}"
            )

    # 4. Zero lexical / conceptual topic overlap between test and train/val
    non_test = train_tasks + val_tasks
    non_test_slugs = {t["theme_slug"] for t in non_test}
    non_test_titles = {t["title"].lower() for t in non_test}
    for te in test_tasks:
        assert te["theme_slug"] not in non_test_slugs
        assert te["title"].lower() not in non_test_titles

    suspicious_pairs: list[tuple[str, str, set[str], float]] = []
    for te in test_tasks:
        te_toks = _subject_tokens(f"{te['theme_slug'].replace('_', ' ')} {te['title']}")
        assert len(te_toks) >= 1, f"Test task {te['task_id']} lacks distinctive subject tokens"
        for tr in non_test:
            tr_toks = _subject_tokens(f"{tr['theme_slug'].replace('_', ' ')} {tr['title']}")
            shared = te_toks & tr_toks
            union = te_toks | tr_toks
            jacc = (len(shared) / len(union)) if union else 0.0
            # Flag if sharing >= 2 distinctive subject nouns OR Jaccard >= 0.34 OR same-domain any distinctive noun match
            if len(shared) >= 2 or jacc >= 0.34 or (te["domain"] == tr["domain"] and len(shared) >= 1):
                suspicious_pairs.append((te["task_id"], tr["task_id"], shared, jacc))

    if suspicious_pairs:
        details = "\n".join(
            f"  TEST {a} vs {b} | shared={sorted(s)} | jaccard={j:.2f}"
            for a, b, s, j in suspicious_pairs
        )
        raise AssertionError(
            f"Detected potential test vs train/val topic overlap ({len(suspicious_pairs)} pairs):\n{details}"
        )

    # Compute summary stats
    brief_lens = [len(t["brief"]) for t in all_tasks]
    return {
        "total": len(all_tasks),
        "splits": {k: len(v) for k, v in splits.items()},
        "per_domain": {d: dict(domain_split_counts[d]) for d in DOMAINS},
        "unique_task_ids": len(seen_ids),
        "unique_theme_slugs": len(seen_slugs),
        "unique_titles": len(seen_titles),
        "brief_chars_min": min(brief_lens),
        "brief_chars_mean": round(sum(brief_lens) / len(brief_lens), 1),
        "brief_chars_max": max(brief_lens),
        "test_overlap_violations": len(suspicious_pairs),
    }


def write_jsonl(path: Path, records: list[dict[str, Any]]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as f:
        for rec in records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")


def main() -> None:
    splits = build_tasks()
    stats = validate_tasks(splits)

    out_files = {
        "train": DATA_DIR / "tasks_train.jsonl",
        "val": DATA_DIR / "tasks_val.jsonl",
        "test": DATA_DIR / "tasks_test.jsonl",
    }
    for split_name, path in out_files.items():
        write_jsonl(path, splits[split_name])

    print("=== Phase 2 Task Bank Built & Verified ===")
    print(json.dumps(stats, indent=2, ensure_ascii=False))
    for split_name, path in out_files.items():
        print(f"  Wrote {len(splits[split_name]):3d} records -> {path}")


if __name__ == "__main__":
    main()
