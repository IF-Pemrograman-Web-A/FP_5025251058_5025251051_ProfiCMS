<?php
/**
 * Allow-list sanitizer for ProfiCMS rich-text content.
 * Rich text is intentionally limited to formatting, links, and uploaded images.
 */
function proficms_sanitize_rich_html(string $html): string
{
    $allowedTags = ['p', 'div', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'h2', 'h3', 'blockquote', 'a', 'img'];

    if (!class_exists('DOMDocument')) {
        $clean = strip_tags($html, '<p><div><br><strong><b><em><i><u><ul><ol><li><h2><h3><blockquote><a><img>');
        $clean = preg_replace_callback('/<(p|div|br|strong|b|em|i|u|ul|ol|li|h2|h3|blockquote|a|img)\b([^>]*)>/i', function ($match) {
            $tag = strtolower($match[1]);
            $raw = $match[2];
            if (!in_array($tag, ['a', 'img'], true)) return '<' . $tag . '>';
            preg_match_all('/([a-zA-Z_:][a-zA-Z0-9_:.-]*)\s*=\s*(?:"([^"]*)"|\'([^\']*)\'|([^\s>]+))/', $raw, $attributes, PREG_SET_ORDER);
            $safe = [];
            foreach ($attributes as $attribute) {
                $name = strtolower($attribute[1]);
                $value = $attribute[2] !== '' ? $attribute[2] : ($attribute[3] !== '' ? $attribute[3] : ($attribute[4] ?? ''));
                if ($tag === 'a' && in_array($name, ['href', 'title'], true)) {
                    if ($name === 'href' && $value !== '' && !preg_match('/^(https?:\/\/|mailto:|tel:|\/|#)/i', $value)) continue;
                    $safe[$name] = $value;
                }
                if ($tag === 'img' && in_array($name, ['src', 'alt', 'title'], true)) {
                    if ($name === 'src' && !preg_match('/^(\/?uploads\/[a-zA-Z0-9._-]+|https?:\/\/localhost:8000\/uploads\/[a-zA-Z0-9._-]+)$/i', $value)) continue;
                    $safe[$name] = $value;
                }
            }
            $attributesOut = '';
            foreach ($safe as $name => $value) {
                $attributesOut .= ' ' . $name . '="' . htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') . '"';
            }
            if ($tag === 'a') $attributesOut .= ' rel="noopener noreferrer"';
            if ($tag === 'img') $attributesOut .= ' loading="lazy"';
            return '<' . $tag . $attributesOut . ($tag === 'img' ? ' />' : '>');
        }, $clean);
        return $clean;
    }

    $previous = libxml_use_internal_errors(true);
    $dom = new DOMDocument('1.0', 'UTF-8');
    $dom->loadHTML('<?xml encoding="utf-8" ?><div id="proficms-root">' . $html . '</div>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD);
    $root = $dom->getElementsByTagName('div')->item(0);

    if (!$root) {
        libxml_clear_errors();
        libxml_use_internal_errors($previous);
        return '';
    }

    $walk = function ($parent) use (&$walk, $allowedTags, $dom) {
        $children = [];
        foreach ($parent->childNodes as $child) {
            $children[] = $child;
        }

        foreach ($children as $node) {
            if ($node->nodeType === XML_ELEMENT_NODE) {
                $tag = strtolower($node->nodeName);

                if (!in_array($tag, $allowedTags, true)) {
                    $text = $dom->createTextNode($node->textContent ?? '');
                    $parent->replaceChild($text, $node);
                    continue;
                }

                $allowedAttributes = [];
                if ($tag === 'a') $allowedAttributes = ['href', 'title'];
                if ($tag === 'img') $allowedAttributes = ['src', 'alt', 'title'];

                $attributes = [];
                if ($node->hasAttributes()) {
                    foreach ($node->attributes as $attribute) {
                        $attributes[] = $attribute->name;
                    }
                }
                foreach ($attributes as $attributeName) {
                    if (!in_array(strtolower($attributeName), $allowedAttributes, true)) {
                        $node->removeAttribute($attributeName);
                    }
                }

                if ($tag === 'a') {
                    $href = trim($node->getAttribute('href'));
                    if ($href !== '' && !preg_match('/^(https?:\/\/|mailto:|tel:|\/|#)/i', $href)) {
                        $node->removeAttribute('href');
                    }
                    $node->setAttribute('rel', 'noopener noreferrer');
                }

                if ($tag === 'img') {
                    $src = trim($node->getAttribute('src'));
                    $validLocal = preg_match('/^(\/)?uploads\/[a-zA-Z0-9._-]+$/', $src);
                    $validLocalHost = preg_match('/^https?:\/\/localhost:8000\/uploads\/[a-zA-Z0-9._-]+$/i', $src);
                    if (!$validLocal && !$validLocalHost) {
                        $parent->removeChild($node);
                        continue;
                    }
                    $node->setAttribute('loading', 'lazy');
                }
            }

            if ($node->parentNode) {
                $walk($node);
            }
        }
    };

    $walk($root);
    $output = '';
    foreach ($root->childNodes as $child) {
        $output .= $dom->saveHTML($child);
    }

    libxml_clear_errors();
    libxml_use_internal_errors($previous);
    return $output;
}
