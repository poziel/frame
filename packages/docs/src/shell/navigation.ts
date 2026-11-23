import {computed, h} from 'vue';
import {FrameIcon} from '@frame/core';
import type {Frame, MenuItem, MenuDestinationItem} from '@frame/core';
import {guidePages} from '../guides/pages';
import {layoutPages} from '../layouts/layoutPages';
import {componentExamples} from '../examples/componentCatalog';
import {typeDocs} from '../examples/typeDocs';
import componentPages from '../markdown/componentPages.json';

/** Builds Docs contributions; active selection follows the actual workspace document. */
export function documentationNavigation(frame: Frame): MenuItem[] {
  const current = computed(() => {
    const pane = frame.workspace.activePane.value;
    const tab = frame.workspace.activeTabs.value[pane];
    return tab
      ? frame.workspace.tabs.value.find((item) => item.id === tab)?.props
      : frame.workspace.panes.value.find((item) => item.id === pane)?.props;
  });
  const destination = (
    id: string,
    label: string,
    href: string,
    key: string,
    value: string
  ): MenuDestinationItem => {
    const path =
      key === 'name'
        ? `reference/api/${value}.md`
        : key === 'componentId'
          ? (componentPages as Record<string, string>)[value]
          : key === 'pageId'
            ? `${guidePages.some((page) => page.id === value) ? 'guides' : 'layouts'}/${value}.md`
            : value;
    return {
      id,
      type: 'destination',
      label,
      href,
      active: () =>
        current.value?.[key] === value ||
        (path !== undefined && current.value?.path === path),
    };
  };
  const components = (modules: boolean): MenuItem[] =>
    componentExamples
      .filter((item) => (item.group === 'Modules') === modules)
      .flatMap((item) => {
        const path = (componentPages as Record<string, string>)[item.id];
        if (!modules && !path) return [];
        return [
          destination(
            `component.${item.id}`,
            item.title,
            modules
              ? `#/modules/${item.id}`
              : `#/docs/${encodeURIComponent(path!)}`,
            'componentId',
            item.id
          ),
        ];
      });
  return [
    {
      id: 'guides',
      type: 'dropdown',
      label: 'Guides',
      icon: () => h(FrameIcon, {name: 'book'}),
      items: [
        ...guidePages.map((page) =>
          destination(
            `guide.${page.id}`,
            page.title,
            `#/guide/${page.id}`,
            'pageId',
            page.id
          )
        ),
        destination(
          'guide.shells',
          'Application shells',
          '#/docs/guides%2Fapplication-shells.md',
          'path',
          'guides/application-shells.md'
        ),
      ],
    },
    {
      id: 'layouts',
      type: 'dropdown',
      label: 'Layouts',
      icon: () => h(FrameIcon, {name: 'layout'}),
      items: layoutPages.map((page) =>
        destination(
          `layout.${page.id}`,
          page.title,
          `#/layouts/${page.id}`,
          'pageId',
          page.id
        )
      ),
    },
    {
      id: 'components',
      type: 'dropdown',
      label: 'Components',
      icon: () => h(FrameIcon, {name: 'symbol-class'}),
      items: components(false),
    },
    {
      id: 'modules',
      type: 'dropdown',
      label: 'Modules',
      icon: () => h(FrameIcon, {name: 'package'}),
      items: components(true),
    },
    {
      id: 'api',
      type: 'dropdown',
      label: 'API',
      icon: () => h(FrameIcon, {name: 'references'}),
      items: Object.keys(typeDocs).map((name) =>
        destination(
          `api.${name}`,
          name,
          `#/api/${encodeURIComponent(name)}`,
          'name',
          name
        )
      ),
    },
  ];
}
