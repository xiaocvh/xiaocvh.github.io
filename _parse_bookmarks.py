# -*- coding: utf-8 -*-
"""Parse Netscape bookmark HTML into window.BOOKMARK_DATA for the homepage."""
import html
import json
import re
import sys
import unicodedata
from html.parser import HTMLParser
from pathlib import Path

CF_RE = re.compile(r'[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff\u0000-\u001f]')


def clean_title(s, limit=110):
    s = html.unescape(s or '')
    s = CF_RE.sub('', s)
    s = unicodedata.normalize('NFKC', s)
    s = re.sub(r'\s+', ' ', s).strip()
    return s if len(s) <= limit else s[:limit - 1].rstrip() + '…'


class BookmarkParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=False)
        self.root = {'name': '', 'folders': [], 'links': []}
        self.stack = [self.root]
        self.pending_folder = None
        self.pending_link = None
        self.capture = None
        self.buf = []

    def handle_starttag(self, tag, attrs):
        t = tag.lower()
        a = dict(attrs)
        if t == 'h3':
            self.pending_folder = {'name': '', 'folders': [], 'links': []}
            self.capture = 'folder'
            self.buf = []
        elif t == 'a' and 'href' in a:
            # 只还原 &amp;，避免 &lang= / &currency= 这类 URL 参数被当成 HTML 实体
            self.pending_link = {
                'url': a['href'].strip().replace('&amp;', '&'),
                'title': '',
                'icon': a.get('icon', '') or '',
            }
            self.capture = 'link'
            self.buf = []
        elif t == 'dl':
            if self.pending_folder is not None:
                self.stack[-1]['folders'].append(self.pending_folder)
                self.stack.append(self.pending_folder)
                self.pending_folder = None

    def handle_data(self, data):
        if self.capture:
            self.buf.append(data)

    def handle_endtag(self, tag):
        t = tag.lower()
        if t == 'h3' and self.capture == 'folder':
            self.pending_folder['name'] = clean_title(''.join(self.buf), 60)
            self.capture = None
        elif t == 'a' and self.capture == 'link':
            self.pending_link['title'] = clean_title(''.join(self.buf))
            url = self.pending_link['url']
            if url.lower().startswith(('http://', 'https://')):
                self.stack[-1]['links'].append(self.pending_link)
            self.pending_link = None
            self.capture = None
        elif t == 'dl' and len(self.stack) > 1:
            self.stack.pop()


def walk(node, path=()):
    """Yield (folder_path, folder_node, direct_links) in original order."""
    if path:
        yield path, node
    for f in node['folders']:
        yield from walk(f, path + (f['name'],))


def generate(src, out):
    text = src.read_text(encoding='utf-8-sig')
    p = BookmarkParser()
    p.feed(text)
    icons = []
    icon_map = {}

    def icon_index(data):
        if not data.startswith('data:image/'):
            return -1
        if data not in icon_map:
            icon_map[data] = len(icons)
            icons.append(data)
        return icon_map[data]

    groups = []
    total = 0
    for path, node in walk(p.root):
        if not node['links']:
            continue
        items = []
        for l in node['links']:
            items.append({
                't': l['title'] or l['url'],
                'u': l['url'],
                'ic': icon_index(l['icon']),
            })
            total += 1
        groups.append({
            'id': 'g' + str(len(groups)),
            'name': path[-1],
            'path': list(path),
            'items': items,
        })

    data = {
        'date': src.stem.replace('bookmarks_', ''),
        'total': total,
        'icons': icons,
        'groups': groups,
    }
    js = ('// 由 Chrome 书签导出文件自动生成，按文件夹分组；图标已去重内嵌，零外部请求。\n'
          'window.BOOKMARK_DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
    out.write_text(js, encoding='utf-8')
    print(f'groups={len(groups)} total={total} icons={len(icons)} bytes={out.stat().st_size}')
    for g in groups:
        print(f"  {' / '.join(g['path'])}: {len(g['items'])}")


if __name__ == '__main__':
    generate(Path(sys.argv[1]), Path(sys.argv[2]))
