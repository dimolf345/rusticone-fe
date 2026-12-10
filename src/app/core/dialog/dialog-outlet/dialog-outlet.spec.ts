import { ComponentRef, DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { DialogOutletRegistry } from '../dialog-outlet-registry.service';
import { DialogOutletComponent } from './dialog-outlet';

describe('DialogOutletComponent', () => {
  let component: DialogOutletComponent;
  let fixture: ComponentFixture<DialogOutletComponent>;
  let template: DebugElement;
  let _componentRef: ComponentRef<DialogOutletComponent>;

  const _testIdPrefix = 'Dialog Outlet - ';

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DialogOutletComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(DialogOutletComponent);
    component = fixture.componentInstance;
    template = fixture.debugElement;
    _componentRef = fixture.componentRef;
    fixture.detectChanges();
  });

  it('should create the dialog outlet component', () => {
    expect(component).toBeTruthy();
  });

  describe('Layout', () => {
    it('should render an empty host element', () => {
      expect((template.nativeElement as HTMLElement).childNodes.length).toBe(0);
    });
  });

  describe('Behavior', () => {
    let registry: DialogOutletRegistry;

    beforeEach(() => {
      registry = TestBed.inject(DialogOutletRegistry);
    });

    it('should register its ViewContainerRef on initialization', () => {
      expect(() => registry.getOutlet()).not.toThrow();
    });

    it('should unregister its ViewContainerRef on destruction', () => {
      fixture.destroy();
      expect(() => registry.getOutlet()).toThrow(/No DialogOutletComponent is mounted/);
    });
  });
});
