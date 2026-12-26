import { CONTROLS, type ControlPicture, type Way } from '../story/controls';
import { followWay } from './way';
import { paperBehind } from './paper';

/**
 * A paper tag in the top left corner that unfolds into a reminder of the controls.
 * It shows the ones for however the player last played: keys or touch.
 */
export class ControlsTag {
  private readonly button = document.createElement('button');
  private readonly sheet = document.createElement('dl');

  /** `turned` runs as the player unfolds it or folds it away. */
  constructor(parent: HTMLElement, turned: (open: boolean) => void = () => {}) {
    const holder = document.createElement('div');
    holder.className = 'controls';

    this.button.type = 'button';
    this.button.textContent = 'Controls';
    this.button.setAttribute('aria-controls', 'controls-sheet');
    this.sheet.id = 'controls-sheet';
    holder.append(this.button, this.sheet);
    parent.append(holder);
    paperBehind(this.button, 'tag');
    paperBehind(this.sheet, 'sheet');

    this.fold(true);
    followWay((way) => this.write(way));

    this.button.addEventListener('click', (event) => {
      this.fold(!this.sheet.hidden);
      turned(!this.sheet.hidden);
      // After a tap or a mouse click, let go, so later keys go to Maude and not to this button.
      if (event.detail > 0) this.button.blur();
    });
    window.addEventListener('keydown', (event) => {
      if (event.code === 'Escape') this.fold(true);
    });
  }

  private fold(away: boolean): void {
    this.sheet.hidden = away;
    this.button.setAttribute('aria-expanded', String(!away));
  }

  private write(way: Way): void {
    this.sheet.replaceChildren(
      ...CONTROLS.map((control) => {
        const { words, picture } = control[way];
        const row = document.createElement('div');
        const action = document.createElement('dt');
        action.textContent = control.action;
        const how = document.createElement('dd');
        how.textContent = words;
        row.append(action, how);
        if (picture) row.append(draw(picture));
        return row;
      }),
    );
  }
}

/** The words already say it all, so screen readers skip the drawing. */
function draw(picture: ControlPicture): HTMLElement {
  const drawing = document.createElement('dd');
  drawing.setAttribute('aria-hidden', 'true');
  if (picture.kind === 'button') {
    drawing.className = 'press';
    for (const name of ['hop', 'peck']) {
      const button = document.createElement('i');
      button.classList.toggle('this', name === picture.name);
      drawing.append(button);
    }
    return drawing;
  }
  if (picture.kind === 'leftHalf') {
    drawing.className = 'halves';
    drawing.append(document.createElement('i'));
    return drawing;
  }
  // Four keys are the walking ones; fewer stand in a row.
  drawing.className = picture.groups.every((keys) => keys.length === 4) ? 'keys' : 'keys row';
  drawing.append(
    ...picture.groups.map((keys) => {
      // Walking keys are laid out as on a keyboard: one on top, three below.
      const group = document.createElement('span');
      group.append(
        ...keys.map((key) => {
          const cap = document.createElement('kbd');
          cap.textContent = key;
          return cap;
        }),
      );
      return group;
    }),
  );
  return drawing;
}
