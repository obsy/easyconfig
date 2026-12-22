/*****************************************************************************/

function setCookie(cname, cvalue, cexpire) {
	var d = new Date();
	var expire = (cexpire || 31536000);
	d.setTime(d.getTime() + (expire * 1000));
	document.cookie = cname + '=' + cvalue + ';' + 'expires=' + d.toUTCString() + ';path=/';
}

function getCookie(cname) {
	var name = cname + '=';
	var ca = document.cookie.split(';');
	for (var i = 0; i < ca.length; i++) {
		var c = ca[i];
		while (c.charAt(0) == ' ') {
			c = c.substring(1);
		}
		if (c.indexOf(name) == 0) {
			return c.substring(name.length, c.length);
		}
	}
	return '';
}

function getRandomString() {
	return '' + String.fromCharCode(0|Math.random()*26+97) + Math.random().toString(36).substring(2, 9);
}

function setTheme(mode) {
	switch (mode) {
		case '0':
			document.body.classList.remove('darkmode');
			setCookie('easyconfig_darkmode', '0');
			break;
		case '1':
			document.body.classList.add('darkmode');
			setCookie('easyconfig_darkmode', '1');
			break;
		default:
			if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
				document.body.classList.add('darkmode');
			} else {
				document.body.classList.remove('darkmode');
			}
			setCookie('easyconfig_darkmode', '2');
	}
}

function showIcon() {
	feather.replace({'width':18, 'height':18});
}

var defClientTypeOf = {};
async function loadDefClientTypeOf() {
	var file = 'def_clienttypeof.json';
	var r = await fetch('/easyconfig/' + file, { cache: 'no-cache' });
	if (!r.ok) {
		throw new Error(file + ': HTTP ' + r.status);
	}

	var text = await r.text();
	var raw = JSON.parse(text.replace(/^\uFEFF/, '').replace(/^\s*\/\/.*$/gm, ''));
	var key;

	if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
		throw new Error(file + ': plik musi zawierać obiekt {"klucz": "opis"}');
	}
	if (Object.keys(raw).length === 0) {
		throw new Error(file + ': plik jest pusty');
	}
	for (key in raw) {
		if (typeof raw[key] !== 'string' || raw[key].trim() === '') {
			throw new Error(file + ': wartość dla "' + key + '" musi być niepustym tekstem');
		}
	}
	return raw;
}

var defDns = [];
async function loadDefDns() {
	var file = 'def_dns.json';
	var r = await fetch('/easyconfig/' + file, { cache: 'no-cache' });
	if (!r.ok) {
		throw new Error(file + ': HTTP ' + r.status);
	}

	var text = await r.text();
	var raw = JSON.parse(text.replace(/^\uFEFF/, '').replace(/^\s*\/\/.*$/gm, ''));
	var ids = {};
	var i, j, e, label;

	if (!Array.isArray(raw)) {
		throw new Error(file + ': plik musi zawierać tablicę [ {...}, {...} ]');
	}
	if (raw.length === 0) {
		throw new Error(file + ': plik jest pusty');
	}

	for (i = 0; i < raw.length; i++) {
		e = raw[i];
		label = 'wpis #' + (i + 1);

		if (e === null || typeof e !== 'object' || Array.isArray(e)) {
			throw new Error(file + ': ' + label + ': musi być obiektem');
		}
		if (typeof e.id !== 'number' || !isFinite(e.id)) {
			throw new Error(file + ': ' + label + ': "id" musi być liczbą');
		}
		label = 'wpis id=' + e.id;
		if (ids[e.id]) {
			throw new Error(file + ': ' + label + ': zduplikowane "id"');
		}
		ids[e.id] = true;

		if (typeof e.name !== 'string' || e.name.trim() === '') {
			throw new Error(file + ': ' + label + ': "name" musi być niepustym tekstem');
		}
		if (!Array.isArray(e.ip) || e.ip.length === 0) {
			throw new Error(file + ': ' + label + ': "ip" musi być niepustą tablicą');
		}
		for (j = 0; j < e.ip.length; j++) {
			if (typeof e.ip[j] !== 'string' || e.ip[j].trim() === '') {
				throw new Error(file + ': ' + label + ': "ip[' + j + ']" musi być niepustym tekstem');
			}
		}
		if (typeof e.url !== 'string' || e.url.trim() === '') {
			throw new Error(file + ': ' + label + ': "url" musi być niepustym tekstem');
		}
	}
	return raw;
}

var manuf = null;
async function loadManuf() {
	var file = 'manuf.json.gz';
	var r = await fetch('/easyconfig/' + file, { cache: 'no-cache' });
	if (!r.ok) {
		throw new Error(file + ': HTTP ' + r.status);
	}

	var stream = r.body.pipeThrough(new DecompressionStream('gzip'));
	var text = await new Response(stream).text();
	manuf = JSON.parse(text.replace(/^\uFEFF/, ''));
	return manuf;
}

async function easyconfig_onload() {
	showIcon();
	setTheme(getCookie('easyconfig_darkmode'));

	var value;
	var text;
	var e1 = removeOptions('wan_netmask');
	var e2 = removeOptions('network_netmask');
	var e3 = removeOptions('vpn_wireguard_netmask_idx');
	var e4 = removeOptions('vpn_wireguard_allowed_netmask_idx_idy');
	for (var idx = 0; idx <= 32; idx++) {
		value = cidrToMask(idx);
		text = '/' + idx + ' (' + value + ')';
		addOption(e1, value, text);
		addOption(e2, value, text);
		addOption(e3, value, text);
		addOption(e4, value, text);
	}

	try {
		defClientTypeOf = await loadDefClientTypeOf();
	} catch (e) {
		console.error('Błąd wczytywania konfiguracji: ' + e.message);
	}
	defClientTypeOf[''] = 'nieokreślony';

	try {
		defDns = await loadDefDns();
	} catch (e) {
		console.error('Błąd wczytywania konfiguracji: ' + e.message);
	}

	try {
		await loadManuf();
	} catch (e) {
		manuf = null;
		console.error('Błąd wczytywania pliku manuf.json.gz: ' + e.message);
	}

	var inittoken = '00000000000000000000000000000000';
	var cookieToken = getCookie('easyconfig_token');
	currentSession.token = inittoken;
	if (cookieToken.length == 32) {
		currentSession.token = cookieToken;
		ubus('session', 'list', {}, function(data) {
			if (!data.error && data.result[0] === 0 && data.result[1] && data.result[1].ubus_rpc_session == cookieToken) {
				loginok(data.result[1], true);
			} else {
				currentSession.token = inittoken;
				setCookie('easyconfig_token', '', -1);
			}
		}, function(status) {
			currentSession.token = inittoken;
		}, false);
	}

	ubus_call_nomsg('easyconfig', 'prelogin', {}, function(data) {
		if (data.response.length > 0) {
			setValue('prelogin', parseMarkdown((data.response[0]).replace(/\\n/g, '\n')));
		}
	});
}

function jsonEncode(data) {
	return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(data))));
}

function jsonDecode(data) {
	return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(data), c => c.charCodeAt(0))));
}

function string2color(str) {
	var hash = 0;
	for (var i = 0; i < str.length; i++) {
		hash = str.charCodeAt(i) + ((hash << 5) - hash);
	}
	var color = '#';
	for (var i = 0; i < 3; i++) {
		var value = (hash >> (i * 8)) & 0xFF;
		color += ('00' + value.toString(16)).slice(-2);
	}
	return color;
}

function rgb2hex(rgb) {
	if (/^#[0-9A-F]{6}$/i.test(rgb)) return rgb;

	rgb = rgb.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/);
	function hex(x) {
		return ('0' + parseInt(x).toString(16)).slice(-2);
	}
	return '#' + hex(rgb[1]) + hex(rgb[2]) + hex(rgb[3]);
}

function getCssVariable(variable, fallback) {
	return getProperty(variable).trim() || fallback;
}

function getProperty(variable) {
	return window.getComputedStyle(document.body).getPropertyValue(variable);
}

function escapeShell(s) {
	return String(s)
		.replace(/\\/g, '\\\\')
		.replace(/\$/g, '\\$')
		.replace(/"/g, '\\"')
		.replace(/`/g, '\\`');
}

function lz(n) {
	return (n < 10 ? '0' : '') + n;
}

function formatDateTime(s) {
	if (s.length == 14) {
		return s.replace(/(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/, "$1-$2-$3 $4:$5:$6");
	} else if (s.length == 12) {
		return s.replace(/(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})/, "$1-$2-$3 $4:$5");
	} else if (s.length == 8) {
		return s.replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3");
	} else if (s.length == 6) {
		return s.replace(/(\d{4})(\d{2})/, "$1-$2");
	}
	return s;
}

function getDateTimeSince(sec) {
	var d = new Date(new Date().getTime() - sec * 1000);
	return '' + d.getFullYear() + '-' + lz(d.getMonth() + 1) + '-' + lz(d.getDate()) + ' ' +
		lz(d.getHours()) + ':' + lz(d.getMinutes()) + ':' + lz(d.getSeconds());
}

function freq2band(freq) {
	if (freq >= 2412 && freq <= 2484) {
		return 2;
	}
	if (freq >= 5160 && freq <= 5885) {
		return 5;
	}
	if (freq >= 5955 && freq <= 7115) {
		return 6;
	}
	return 0;
}

function hrband(band) {
	switch (band) {
		case 2:
			return '2.4 GHz';
		case 5:
			return '5 GHz';
		case 6:
			return '6 GHz';
		default:
			return '-';
	}
}

function escapeHTML(str) {
	var tagsToReplace = {
		'&': '&amp;',
		'<': '&lt;',
		'>': '&gt;',
		'"': '&quot;',
		"'": '&#39;'
	};

	return String(str).replace(/[&<>"']/g, function(tag) {
		return tagsToReplace[tag];
	});
}

function addOption(element, value, text, attrs) {
	var opt = document.createElement('option');
	opt.value = value;
	opt.textContent = text;
	if (attrs) {
		for (var key in attrs) {
			if (!Object.prototype.hasOwnProperty.call(attrs, key)) { continue }
			if (key === 'disabled') {
				opt[key] = !!attrs[key];
			} else {
				opt.setAttribute(key, attrs[key]);
			}
		}
	}
	element.appendChild(opt);
}

/*****************************************************************************/

function cleanError(e) {
	proofreadText(document.getElementById(e), function(text){ return 0; }, 0);
}

function proofreadHost(input) {
	proofreadText(input, validateHost, 0);
}

function proofreadIp(input) {
	proofreadText(input, validateIP, 0);
}

function proofreadText(input, proofFunction, validReturnCode) {
	if (input.disabled != true) {
		var e = input.closest('div');
		if (proofFunction(input.value) == validReturnCode) {
			input.style.color = null;
			removeClasses(e, ['has-error']);
		} else {
			input.style.color = 'var(--ec-danger)';
			addClasses(e, ['has-error']);
		}
	}
}

function proofreadLengthRange(input, min, max) {
	proofreadText(input, function(text){return validateLengthRange(text,min,max)}, 0);
}

function proofreadBytesLengthRange(input, min, max) {
	proofreadText(input, function(text){return validateBytesLengthRange(text,min,max)}, 0);
}

function proofreadNumericRange(input, min, max) {
	proofreadText(input, function(text){return validateNumericRange(text,min,max)}, 0);
}

function proofreadNumeric(input) {
	proofreadText(input, function(text){return validateNumeric(text)}, 0);
}

function proofreadFloat(input) {
	proofreadText(input, function(text){return validateFloat(text)}, 0);
}

function proofreadussd(input) {
	proofreadText(input, validateussd, 0);
}

function proofreadMAC(input) {
	proofreadText(input, validateMAC, 0);
}

function validateHost(name) {
	var errorCode = 0;

	if (name == "") {
		errorCode = 1;
	} else if (name.match(/[^a-zA-Z0-9.\-]/) !== null) {
		errorCode = 2;
	}
	return errorCode;
}

function validateIP(address) {
	var errorCode = 0;
	if (address == '0.0.0.0') {
		errorCode = 1;
	} else if (address == '255.255.255.255') {
		errorCode = 2;
	} else {
		var ipFields = address.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
		if (ipFields == null) {
			errorCode = 3;
		} else {
			for (var field = 1; field <= 4; field++) {
				if (ipFields[field] > 255) {
					errorCode = 4;
				}
			}
		}
	}
	return errorCode;
}

function validateLengthRange(text, min, max) {
	var errorcode = 0;
	if(text.length < min) {
		errorcode = 1;
	}
	if(text.length > max) {
		errorcode = 2;
	}
	return errorcode;
}

function validateBytesLengthRange(text, min, max) {
	var errorcode = 0;
	var textbytes = new TextEncoder().encode(text).length;
	if(textbytes < min) {
		errorcode = 1;
	}
	if(textbytes > max) {
		errorcode = 2;
	}
	return errorcode;
}

function validateNumericRange(num, min, max) {
	var errorCode = num.match(/^[\d]+$/) == null ? 1 : 0;
	if (errorCode == 0) {
		errorCode = num < min ? 2 : 0;
	}
	if (errorCode == 0) {
		errorCode = num > max ? 3 : 0;
	}
	return errorCode;
}

function validateNumeric(num) {
	return num.match(/^[\d]+$/) == null ? 1 : 0;
}

function validateFloat(num) {
	var floatRegex = /^-?\d+(?:[.]\d*?)?$/;
	if (!floatRegex.test(num))
		return 1;

	var val = parseFloat(num);
	if (isNaN(val))
		return 1;
	return 0;
}

function validateussd(name) {
	var errorCode = 0;

	if (name == "") {
		errorCode = 1;
	} else if (name.match(/[^0-9\*#]/) !== null) {
		errorCode = 2;
	}
	return errorCode;
}

function validateMAC(mac) {
	var errorCode = 0;
	var fields = mac.split(/:/);
	if (fields.length != 6) {
		errorCode = 2;
	} else {
		for (var idx = 0; idx < 6 && errorCode == 0; idx++) {
			var field = fields[idx];
			if (field.match(/^[0-9A-Fa-f]{2}$/) == null) {
				errorCode = 1;
			}
		}
	}
	return errorCode;
}

function getLabelText(element) {
	var labels = document.getElementsByTagName('LABEL');
	for (var i = 0; i < labels.length; i++) {
		if (labels[i].htmlFor != '') {
			if (labels[i].htmlFor == element)
				return labels[i].innerText;
		}
	}
	return '???';
}

function checkField(element, proofFunction) {
	if (proofFunction(getValue(element)) != 0) {
		showMsg('Błąd w polu ' + getLabelText(element), true);
		return true;
	}
	return false;
}

function checkFieldAllowEmpty(element, proofFunction) {
	var val = getValue(element);
	if (proofFunction(val) != 0) {
		if (val != '') {
			showMsg('Błąd w polu ' + getLabelText(element), true);
			return true;
		}
	}
	var e = document.getElementById(element);
	e.style.color = null;
	removeClasses(e.closest('div'), [ 'has-error' ]);
	return false;
}

function createRowForModal(key, value) {
	return '<div class="row"><div class="col-xs-5 col-sm-6 text-right">' + key + '</div><div class="col-xs-7 col-sm-6 text-left"><p>' + value + '</p></div></div>';
}

function createRow3ColForModal(key, value1, value2) {
	return '<div class="row">' +
		'<div class="col-xs-4 text-right"><p>' + key + '</p></div>' +
		'<div class="col-xs-4 text-left"><p>' + value1 + '</p></div>' +
		'<div class="col-xs-4 text-left"><p>' + value2 + '</p></div>' +
		'</div>';
}

function createRow4ColForModal(key, value1, value2, value3) {
	return '<div class="row">' +
		'<div class="col-xs-3 text-right">' + key + '</div>' +
		'<div class="col-xs-3 text-left"><p>' + value1 + '</p></div>' +
		'<div class="col-xs-3 text-left"><p>' + value2 + '</p></div>' +
		'<div class="col-xs-3 text-left"><p>' + value3 + '</p></div>' +
		'</div>';
}

function createRow9ColForModal(arr) {
	return '<div class="row">' +
		'<div class="col-xs-1 text-right"><p>' + arr[0] + '</p></div>' +
		'<div class="col-xs-3 text-left"><p>' + arr[1] + '</p></div>' +
		'<div class="col-xs-2 text-left"><p>' + arr[2] + '</p></div>' +
		'<div class="col-xs-1 text-left"><p>' + arr[3] + '</p></div>' +
		'<div class="col-xs-1 text-left"><p>' + arr[4] + '</p></div>' +
		'<div class="col-xs-1 text-left"><p>' + arr[5] + '</p></div>' +
		'<div class="col-xs-1 text-left"><p>' + arr[6] + '</p></div>' +
		'<div class="col-xs-1 text-left"><p>' + arr[7] + '</p></div>' +
		'<div class="col-xs-1 text-left"><p>' + arr[8] + '</p></div>' +
		'</div>';
}

function ipToInt(address) {
	return address.split('.').reduce((acc, oct) => (acc << 8) + parseInt(oct, 10), 0) >>> 0;
}

function cidrToMask(cidr) {
	var arr = [];
	for (var i = 0; i < 4; i++) {
		var shift = Math.min(Math.max(0, cidr - i * 8), 8);
		arr.push(Math.min(Math.max(256 - Math.pow(2, 8 - shift), 0), 255));
	}
	return arr.join('.');
}

function maskToCidr(mask) {
	var octets = mask.split('.');
	if (octets.length !== 4) {
		return '';
	}

	var binary = '';
	for (var i = 0; i < 4; i++) {
		var num = parseInt(octets[i], 10);
		if (num < 0 || num > 255 || isNaN(num)) {
			return '';
		}
		var bin = num.toString(2);
		while (bin.length < 8) {
			bin = '0' + bin;
		}
		binary += bin;
	}

	var cidr = 0;
	for (var j = 0; j < 32; j++) {
		if (binary[j] === '1') {
			cidr++;
		} else {
			break;
		}
	}

	for (var k = cidr; k < 32; k++) {
		if (binary[k] !== '0') {
			return '';
		}
	}

	return cidr;
}

function checkIpType(address, mask) {
	if (mask == '255.255.255.255') { return 1; }
	var ipInt = ipToInt(address);
	var maskInt = ipToInt(mask);
	var networkInt = (ipInt & maskInt) >>> 0;
	var broadcastInt = (networkInt | (~maskInt >>> 0)) >>> 0;

	if (ipInt === networkInt) {
		// network
		return 0;
	} else if (ipInt === broadcastInt) {
		// broadcast
		return 255;
	} else if (ipInt > networkInt && ipInt < broadcastInt) {
		// host
		return 1;
	}
	// outside subnet
	return -1;
}

function checkIpInLanSubnet(address, mask, addresstocheck) {
	if (mask == '255.255.255.255') { return 1; }
	var ipInt = ipToInt(address);
	var maskInt = ipToInt(mask);
	var networkInt = (ipInt & maskInt) >>> 0;
	var broadcastInt = (networkInt | (~maskInt >>> 0)) >>> 0;
	var addresstocheckInt = ipToInt(addresstocheck);

	if (ipInt === networkInt) {
		// network
		return 0;
	} else if (ipInt === broadcastInt) {
		// broadcast
		return 255;
	} else if (ipInt > networkInt && ipInt < broadcastInt) {
		if (addresstocheckInt > networkInt && addresstocheckInt < broadcastInt) {
			// host
			return 1;
		} else {
			return -1;
		}
	}
	// outside subnet
	return -1;
}

/*****************************************************************************/

var modal;

function showPassword(element) {
	var e = document.getElementById(element);
	e.type = (e.type=='password') ? 'text' : 'password';
}

function removeOptions(element) {
	var e = document.getElementById(element);
	for (var idx = e.options.length - 1 ; idx >= 0 ; idx--) {
		e.remove(idx);
	}
	return e;
}

function cleanField(element) {
	document.getElementById(element).value = "";
}

function setValue(element, value) {
	var e = document.getElementById(element);
	if (e.tagName == 'SELECT') {
		for (var i = 0; i < e.options.length; i++) {
			if (e.options[i].value == value) {
				e.selectedIndex = i;
				break;
			}
		}
	} else if (e.tagName == 'P') {
		e.innerHTML = value;
	} else if (e.tagName == 'H3') {
		e.textContent = value;
	} else if (e.tagName == 'SPAN') {
		e.innerHTML = value;
	} else if (e.tagName == 'DIV') {
		e.innerHTML = value;
	} else if (e.type === 'checkbox') {
		e.checked = value;
	} else if (e.type === 'radio') {
		e.checked = value;
	} else {
		e.value = value;
	}
}

function getValue(element) {
	var e = document.getElementById(element);
	if (e.tagName == "SELECT") {
		return e.options[e.selectedIndex].value;
	} else if (e.tagName == "H3") {
		return e.innerHTML;
	} else if (e.tagName == "SPAN") {
		return e.innerHTML;
	} else if (e.type === 'checkbox') {
		return e.checked;
	} else if (e.type === 'radio') {
		return e.checked;
	} else {
		return e.value;
	}
}

function setDisplay(element, show, display = 'block') {
	document.getElementById(element).style.display = (show ? display : 'none');
}

function addClasses(element, classes) {
	for (var i = 0; i < classes.length; i++) {
		if (!element.className.match(new RegExp('(?:^|\\s)' + classes[i] + '(?!\\S)', 'g')))
			element.className += " " + classes[i];
	}
}

function removeClasses(element, classes) {
	for (var i = 0; i < classes.length; i++) {
		element.className = element.className.replace(new RegExp('(?:^|\\s)' + classes[i] + '(?!\\S)', 'g'), '');
	}
}

function toggleClass(element, cl, state) {
	if (typeof element === 'string') element = document.getElementById(element);
	if (!element) return;
	element.classList.toggle(cl, !!state);
}

function showError(element, input, msg) {
	setValue(element, msg);
	setDisplay(element, msg != '');
	if (input && msg != '') {
		var t = document.getElementById(input);
		t.focus();
		t.style.color = 'var(--ec-danger)';
		addClasses(t.closest('div'), ['has-error']);
	}
}

/*****************************************************************************/

function enableDns(value) {
	setElementEnabled("wan_dns1", (value === "custom"), false);
	setElementEnabled("wan_dns2", (value === "custom"), false);

	var e1 = document.getElementById("wan_dns");
	var url = e1.options[e1.selectedIndex].getAttribute("data-url");
	document.getElementById("wan_dns_url").setAttribute("href", url);
	setElementEnabled("wan_dns_url", (url!=""), false);
}

function okdetectwan() {
	var data = JSON.parse(getValue('dialog_val'));

	var cmd = [];
	cmd.push('uci -q del network.wan');
	cmd.push('uci set network.wan=interface');

	if (data.proto == '3g' || data.proto == 'mbim' || data.proto == 'ncm' || data.proto == 'qmi' || data.proto == 'xmm') {
		cmd.push('uci set network.wan.proto=' + data.proto);
		cmd.push('uci set network.wan.device="' + data.device + '"');
		cmd.push('uci set network.wan.apn="' + data.apn + '"');
		cmd.push('uci set network.wan.pincode=' + data.pincode);
	}
	if (data.proto == 'dhcp' || data.proto == 'dhcp_rndis') {
		cmd.push('uci set network.wan.proto=dhcp');
		if (config.devicesection) {
			cmd.push('uci set network.wan.device=' + data.ifname);
		} else {
			cmd.push('uci set network.wan.ifname=' + data.ifname);
		}
	}

	cmd.push('uci commit network');
	cmd.push('ifup wan');

	execute(cmd, showconfig);
}

function canceldetectwan_pin() {
	setDisplay('div_detectwan_pin', false);
}

function okdetectwan_pin() {
	canceldetectwan_pin();

	if (validateNumeric(getValue('detectwan_pin')) != 0) {
		showMsg("Podany PIN nie jest odpowiednią wartością");
	} else {
		var pin = getValue('detectwan_pin');
		ubus_call('easyconfig', 'pincode', { 'proto': getValue('detectwan_proto'), 'device': getValue('detectwan_device'), 'pincode': pin }, function(data) {
			detectwan(pin);
		});
	}
}

function detectwan(pin) {
	ubus_call('easyconfig', 'detect_wan', {}, function(data) {
		if (data.action) {
			if (data.action == 'pinrequired') {
				setValue('detectwan_proto', data.proto);
				setValue('detectwan_device', data.device);
				setDisplay('div_detectwan_pin', true);
				document.getElementById('detectwan_pin').focus();
			}
		} else {
			data.pincode = pin;
			if (data.proto == 'none') {
				showMsg('Nie wykryto żadnego dostępnego połączenia z internetem');
				return;
			}
			var msg = '';
			msg += '<div class="row space"><div class="col-xs-12 text-center">Proponowane ustawienia<hr></div></div>';
			msg += '<div class="row space">';
			msg += '<div class="col-xs-6 text-right">Typ połączenia</div>';
			if (data.proto == 'dhcp' || data.proto == 'dhcp_rndis') {
				msg += '<div class="col-xs-6 text-left">' + wandesc[data.proto] + '</div>';
			}
			if (data.proto == 'dhcp_rndis') {
				msg += '</div>';
				msg += '<div class="row space">';
				msg += '<div class="col-xs-6 text-right">Urządzenie</div>';
				msg += '<div class="col-xs-6 text-left">' + data.ifname + '</div>';
			}
			if (data.proto == '3g' || data.proto == 'mbim' || data.proto == 'ncm' || data.proto == 'qmi' || data.proto == 'xmm') {
				msg += '<div class="col-xs-6 text-left">' + wan[data.proto] + '</div>';
				msg += '</div>';
				msg += '<div class="row space">';
				msg += '<div class="col-xs-6 text-right">Urządzenie</div>';
				msg += '<div class="col-xs-6 text-left">' + data.device + '</div>';
				msg += '</div>';
				msg += '<div class="row space">';
				msg += '<div class="col-xs-6 text-right">APN</div>';
				msg += '<div class="col-xs-6 text-left">' + data.apn + '</div>';
			}
			msg += '</div>';
			msg += '<div class="row"><div class="col-xs-12 text-center"><hr>Zapisać zmiany?</div></div>';
			setValue('dialog_val', JSON.stringify(data));
			showDialog(msg, 'Nie', 'Tak', okdetectwan);
		}
	});
}

function enableWan(proto) {

	if (proto == 'detect') {
		var proto = document.getElementById('wan_proto').getAttribute('data-prev');
		setValue('wan_proto', proto);
		detectwan('');
		return;
	}

	var fields = [];
	if (proto == 'dhcp') {
		fields = ['wan_macaddr'];
		if (!config.swconfig && config.devicesection) { fields.push('wan_vlan'); }
	}
	if (proto == 'static') {
		fields = ['wan_ipaddr', 'wan_gateway', 'wan_macaddr', 'wan_dns1', 'wan_dns2'];
		if (!config.swconfig && config.devicesection) { fields.push('wan_vlan'); }
	}
	if (proto == 'dhcp_rndis') {
		fields = ['wan_device_rndis'];
	}
	if (proto == 'pppoe') {
		fields = ['wan_username', 'wan_password', 'wan_lcpef', 'wan_lcpei'];
		if (!config.swconfig && config.devicesection) { fields.push('wan_vlan'); }
	}
	if (proto == 'mbim' || proto == 'xmm') {
		fields = ['wan_apn', 'wan_device', 'wan_pincode'];
	}
	if (proto == 'modemmanager') {
		fields = ['wan_apn', 'wan_device_mm', 'wan_pincode'];
	}
	if (proto == '3g' || proto == 'ncm' || proto == 'qmi') {
		fields = ['wan_apn', 'wan_device', 'wan_pincode', 'wan_modem_mode'];

		var e = removeOptions('wan_modem_mode');
		var t;
		if (proto == '3g') {
			t = {"":"Wg ustawień modemu","umts":"Wybór automatyczny 3G/2G","umts_only":"Tylko 3G (HSPA/UMTS)","gprs_only":"Tylko 2G (EDGE/GSM)"};
		}
		if (proto == 'ncm') {
			t = {"":"Wg ustawień modemu","auto":"Wybór automatyczny 4G/3G/2G","lte":"Tylko 4G (LTE)","umts":"Tylko 3G (HSPA/UMTS)","gsm":"Tylko 2G (EDGE/GSM)"};
		}
		if (proto == 'qmi') {
			t = {"":"Wg ustawień modemu", "all":"Wybór automatyczny 5G/4G/3G/2G", "lte":"Tylko 4G (LTE-A/LTE)", "umts":"Tylko 3G (HSPA/UMTS)", "gsm":"Tylko 2G (EDGE/GSM)"};
		}
		for (var key in t) {
			addOption(e, key, t[key]);
		}
	}
	if (proto != 'dhcp' && proto != 'static' && proto != 'unknown' && config.wan_ifname_default !== '' && config.wan_ifname_default != 'br-wan') {
		fields.push('wan_waninlan');
	}
	if (proto != 'none' && proto != 'unknown') {
		fields.push('wan_metered');
		fields.push('wan_lanto');
		fields.push('firewall_dmz');

		var e = document.getElementById('wan_proto');
		var tmp = e.options[e.selectedIndex].text;
		setValue('wan_lanto_interface1', tmp);
		setValue('wan_lanto_interface2', tmp);
	}

	var all = ['wan_ipaddr', 'wan_gateway', 'wan_dns', 'wan_dns_url', 'wan_vlan', 'wan_macaddr', 'wan_dns1', 'wan_dns2', 'wan_pincode', 'wan_device', 'wan_device_rndis', 'wan_device_mm', 'wan_apn', 'wan_dashboard_url', 'wan_modem_mode', 'wan_username', 'wan_password', 'wan_lcpef', 'wan_lcpei', 'wan_waninlan', 'wan_metered', 'wan_lanto', 'firewall_dmz'];
	for (var idx = 0; idx < all.length; idx++) {
		setElementEnabled(all[idx], false, false);
	}
	for (var idx = 0; idx < fields.length; idx++) {
		setElementEnabled(fields[idx], true, false);
	}
	if (proto != 'none' && proto != 'static' && proto != 'unknown') {
		var t = (config.wan_dns).slice(0,2).sort().join(',');

		if (config.wan_dns_source == 'stubby') {
			setValue('wan_dns', 'stubby');
		} else if (t == '' || config.wan_dns_source == 'dhcp') {
			setValue('wan_dns', 'isp');
		} else {
			setValue('wan_dns', 'custom');
			for (var idx = 0; idx < defDns.length; idx++) {
				var ip = (defDns[idx].ip).sort();
				if (ip == t) {
					setValue('wan_dns', t);
					break;
				}
			}
		}
		setElementEnabled('wan_dns', true, false);
		enableDns(getValue('wan_dns'));
	}

	setDisplay('div_status_wan', (proto != 'none'));
	setCookie('easyconfig_status_wan', (proto != 'none' ? '1' : '0'));
	document.getElementById('wan_proto').setAttribute('data-prev', getValue('wan_proto'));

	if (proto == 'dhcp_rndis') {
		setElementEnabled('wan_device_rndis', (config.wan_ifnames_rndis).length > 1, true);
		if (config.wan_ifnames_rndis.includes(config.wan_ifname) && config.wan_dashboard_url) {
			document.getElementById('wan_dashboard_url').setAttribute('href', config.wan_dashboard_url);
			setElementEnabled('wan_dashboard_url', true, false);
		}
	}

	if (proto == '3g' || proto == 'mbim' || proto == 'ncm' || proto == 'qmi' || proto == 'xmm') {
		config.services.hasModem = true;
		setDisplay('menu_ussdsms', config.services.ussdsms);
		setDisplay('div_status_modem', true);
		setDisplay('div_system_modem', true);
		setCookie('easyconfig_status_modem', '1');
		setDisplay('div_modem_modemat', true);
	} else if (proto == 'modemmanager') {
		config.services.hasModem = true;
		setDisplay('menu_ussdsms', false);
		setDisplay('div_status_modem', true);
		setDisplay('div_system_modem', true);
		setCookie('easyconfig_status_modem', '1');
		setDisplay('div_modem_modemat', false);
	} else {
		config.services.hasModem = false;
		setDisplay('menu_ussdsms', false);
		setDisplay('div_status_modem', false);
		setDisplay('div_system_modem', false);
		setCookie('easyconfig_status_modem', '0');
		setDisplay('div_modem_modemat', false);
	}
}

function enableWlanEncryption(prefix, encryption, idx) {
	setElementEnabled(prefix + 'wlan_key' + idx, (encryption != 'none' && encryption != ''), false);
}

function enableWlanTXPower(channel, idx) {
	setDisplay('div_wlan_txpower' + idx, (channel != 0));
}

/*****************************************************************************/

function setElementEnabled(element, show, disabled) {
	var e = document.getElementById(element);
	if (show) {
		e.disabled = disabled;
		e.readonly = disabled;
	} else {
		e.disabled = true;
	}
	setDisplay('div_' + element, show);
}

function showMsg(msg, error) {
	closeMsg();

	if (!msg || 0 === msg.length) { msg = 'Proszę czekać...'; }
	var e = document.getElementById('msgtxt');
	e.innerHTML = msg;

	if (error) {
		e.style.color = 'var(--ec-danger)';
		addClasses(e, ['has-error']);
	} else {
		e.style.color = null;
		removeClasses(e, ['has-error']);
	}

	modal = document.getElementById('div_msg');
	modal.style.display = 'block';

	window.onclick = function(event) {
		if (event.target == modal) {
			modal.style.display = 'none';
		}
	}
}

function closeMsg() {
	if (modal) { modal.style.display = 'none'; }
}

function showDialog(msg, default_value, primary_value, primary_callback) {
	setValue('dialog_msg', msg);
	var e = document.getElementById('dialog_btn_default');
	e.value = default_value;
	e.onclick = function(){ setDisplay('div_dialog', false); }
	e = document.getElementById('dialog_btn_primary');
	e.value = primary_value;
	e.onclick = function(){ setDisplay('div_dialog', false); primary_callback(); }
	setDisplay('div_dialog', true);
}

var config;
var currentSession = { counter: 0, expiresTimeoutId: null, timeout: null, token: '00000000000000000000000000000000' };

var ubus = function(path, method, message, successHandler, errorHandler, showWait) {
	if (showWait) {
		showMsg();
	}
	currentSession.counter++;
	var param = JSON.stringify({
		'jsonrpc': '2.0',
		'id': currentSession.counter,
		'method': 'call',
		'params': [
			currentSession.token,
			path,
			method,
			message
		]
	});

	var xhr = typeof XMLHttpRequest != 'undefined'
		? new XMLHttpRequest()
		: new ActiveXObject('Microsoft.XMLHTTP');
	var responseTypeAware = 'responseType' in xhr;
	xhr.open('post', window.location.origin + '/ubus/?' + (new Date()).getTime(), true);
	xhr.setRequestHeader('Content-Type', 'application/json');

	if (responseTypeAware) {
		try {
			xhr.responseType = 'json';
		} catch(e) {
			responseTypeAware = false;
		}
	}
	xhr.onreadystatechange = function() {
		var status = xhr.status;
		if (xhr.readyState == 4) {
			if (showWait) { closeMsg(); }
			if (status == 200) {
				if (currentSession.timeout && !/^0+$/.test(currentSession.token)) { setCookie('easyconfig_token', currentSession.token, currentSession.timeout); }
				successHandler && successHandler(
					responseTypeAware
					? xhr.response
					: JSON.parse(xhr.responseText)
				);
			} else {
				errorHandler && errorHandler(status);
			}
		}
	};
	xhr.send(param);
};

function ubus_error(error) {
	closeMsg();
	if (error == -32002) {
		document.getElementById('system_password').focus();
		location.reload();
	} else {
		showMsg("Błąd pobierania danych!", true);
	}
}

function ubus_call(path, method, message, callback) {
	ubus(path, method, message, function(data) {
		if (data.error) {
			ubus_error(data.error.code);
		} else {
			if (data.result[0] === 0) {
				if (currentSession.expiresTimeoutId) {
					clearTimeout(currentSession.expiresTimeoutId);
					currentSession.expiresTimeoutId = setTimeout(function(){ document.getElementById('system_password').focus(); location.reload(); }, currentSession.timeout * 1000);
				}
				callback(data.result[1]);
			} else {
				showMsg("Błąd pobierania danych!", true);
			}
		}
	}, function(status) {
		showMsg('Błąd pobierania danych!', true);
	}, true);
}

function ubus_call_noerror(path, method, message, callback) {
	ubus(path, method, message, function(data) {
		if (data.error) {
			ubus_error(data.error.code);
		} else {
			if (data.result[0] === 0) {
				if (currentSession.expiresTimeoutId) {
					clearTimeout(currentSession.expiresTimeoutId);
					currentSession.expiresTimeoutId = setTimeout(function(){ document.getElementById('system_password').focus(); location.reload(); }, currentSession.timeout * 1000);
				}
				callback(data.result[1]);
			} else {
				showMsg('Błąd pobierania danych!', true);
			}
		}
	}, function(status) {
		var data = { killed: 1 };
		callback(data);
	}, true);
}

function ubus_call_nomsg(path, method, message, callback) {
	ubus(path, method, message, function(data) {
		if (!data.error && data.result?.[0] === 0) {
			if (currentSession.expiresTimeoutId) {
				clearTimeout(currentSession.expiresTimeoutId);
				currentSession.expiresTimeoutId = setTimeout(function(){ document.getElementById('system_password').focus(); location.reload(); }, currentSession.timeout * 1000);
			}
			callback(data.result[1]);
		}
	}, null, false);
}

function execute(cmd, callback) {
	cmd.unshift('#!/bin/sh');
	cmd.push('rm -- "$0"');
	cmd.push('exit 0');
	cmd.push('');

	var filename = '/tmp/' + getRandomString();
	ubus_call('file', 'write', { 'path': filename, 'data': cmd.join('\n') }, function(data) {
		ubus_call('file', 'exec', { 'command': 'sh', 'params': [ filename ] }, function(data1) {
			callback();
		});
	});
}

function markdownHelp() {
	setDisplay('div_markdownhelp', true);
	var mdhelp = document.getElementById('div_markdownhelp');

	function close() {
		mdhelp.style.display = 'none';
		window.removeEventListener('click', onClick);
		document.removeEventListener('keydown', onKey);
	}
	function onClick(event) {
		if (event.target === mdhelp) { close(); }
	}
	function onKey(event) {
		if (event.key === 'Escape') { close(); }
	}

	window.addEventListener('click', onClick);
	document.addEventListener('keydown', onKey);
}

function markdownPreview() {
	var val = getValue('system_notes');
	if (val.length > 0) {
		showMsg('<div class="text-left">' + parseMarkdown(val) + '</div>');
	} else {
		showMsg('Brak opisu do podglądu');
	}
}

function parseMarkdown(md) {
	var text = String(md).replace(/\r\n?/g, '\n');

	text = text
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;');

	var blocks = [];
	text = text.replace(/```[^\n]*\n([\s\S]*?)```/g, function (m, code) {
		blocks.push('<pre><code>' + code.replace(/\n$/, '') + '</code></pre>');
		return '\u0000' + (blocks.length - 1) + '\u0000';
	});

	function inline(s) {
		var codes = [];
		s = s.replace(/`([^`]+)`/g, function (m, c) {
			codes.push('<code>' + c + '</code>');
			return '\u0001' + (codes.length - 1) + '\u0001';
		});
		function safeUrl(u) {
			return /^(https?:|mailto:|\/|#|\.)/i.test(u) || !/^[a-z][a-z0-9+.-]*:/i.test(u) ? u : '#';
		}
		s = s
			.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, alt, url) {
				return '<img src="' + safeUrl(url) + '" alt="' + alt + '">';
			})
			.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, label, url) {
				return '<a href="' + safeUrl(url) + '">' + label + '</a>';
			})
			.replace(/\*\*(.+?)\*\*|__(.+?)__/g, function (m, a, b) {
				return '<strong>' + (a || b) + '</strong>';
			})
			.replace(/\*(.+?)\*|\b_(.+?)_\b/g, function (m, a, b) {
				return '<em>' + (a || b) + '</em>';
			})
			.replace(/~~(.+?)~~/g, '<del>$1</del>');
		return s.replace(/\u0001(\d+)\u0001/g, function (m, i) {
			return codes[i];
		});
	}

	var lines = text.split('\n');
	var out = [];
	var para = [];
	var listType = null;
	var m, al;

	function alignLine(l) {
		var t = l.trim();
		var r;
		if ((r = t.match(/^-&gt;\s*(\S.*?)\s*&lt;-$/))) return ['center', r[1]];
		if ((r = t.match(/^&lt;&gt;\s*(\S.*?)\s*&lt;&gt;$/))) return ['justify', r[1]];
		if ((r = t.match(/^-&gt;\s*(\S.*)$/))) return ['right', r[1]];
		if ((r = t.match(/^&lt;-\s*(\S.*)$/))) return ['left', r[1]];
		return null;
	}

	function flushPara() {
		if (para.length) {
			out.push('<p>' + inline(para.join(' ')) + '</p>');
			para = [];
		}
	}
	function closeList() {
		if (listType) {
			out.push('</' + listType + '>');
			listType = null;
		}
	}

	for (var i = 0; i < lines.length; i++) {
		var line = lines[i];

		if (/^\s*$/.test(line)) {
			flushPara();
			closeList();
		} else if (/^\u0000\d+\u0000$/.test(line.trim())) {
			flushPara();
			closeList();
			out.push(blocks[parseInt(line.replace(/\u0000/g, ''), 10)]);
		} else if ((m = line.match(/^(#{1,6})\s*(\S.*?)(?:\s+#+)?\s*$/))) {
			flushPara();
			closeList();
			out.push('<h' + m[1].length + '>' + inline(m[2]) + '</h' + m[1].length + '>');
		} else if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
			flushPara();
			closeList();
			out.push('<hr>');
		} else if ((al = alignLine(line))) {
			flushPara();
			closeList();
			out.push('<p style="text-align:' + al[0] + '">' + inline(al[1]) + '</p>');
		} else if ((m = line.match(/^&gt;\s?(.*)$/))) {
			flushPara();
			closeList();
			out.push('<blockquote>' + inline(m[1]) + '</blockquote>');
		} else if ((m = line.match(/^\s*([-*+]|\d+\.)\s+(.*)$/))) {
			flushPara();
			var type = /\d/.test(m[1]) ? 'ol' : 'ul';
			if (listType !== type) {
				closeList();
				out.push('<' + type + '>');
				listType = type;
			}
			out.push('<li>' + inline(m[2]) + '</li>');
		} else {
			closeList();
			para.push(line.trim());
		}
	}
	flushPara();
	closeList();

	return out.join('\n');
}

/*****************************************************************************/

function login() {
	var system_user = getValue('system_login');
	var system_pass = getValue('system_password');

	ubus('session', 'login', { 'username': system_user, 'password': system_pass }, function(data) {
		if (data.error) {
			ubus_error(data.error.code);
		} else {
			if (data.result[0] === 0) {
				if (system_pass == '12345678') { showError('div_securitymsg', '', '<strong>UWAGA!</strong> Wymagana jest zmiana domyślnego hasła do routera!'); }
				loginok(data.result[1], false);
			} else {
				showMsg('Błąd logowania!', true);
				setTimeout(function(){ closeMsg(); }, 3000);
			}
		}
	}, function(status) {
		showMsg('Błąd logowania!', true);
		setTimeout(function(){ closeMsg(); }, 3000);
	}, true);
}

function loginok(session, showlastpage) {
	currentSession.token = session.ubus_rpc_session;

	if (currentSession.expiresTimeoutId) { clearTimeout(currentSession.expiresTimeoutId); }
	currentSession.expiresTimeoutId = setTimeout(function(){ location.reload(); }, session.expires * 1000);
	currentSession.timeout = session.timeout;
	setCookie('easyconfig_token', currentSession.token, session.expires);

	if (getCookie('easyconfig_status_wan') === '1') {
		setDisplay('div_status_wan', true);
	}
	if (getCookie('easyconfig_status_modem') === '1') {
		setDisplay('div_status_modem', true);
		setDisplay('div_system_modem', true);
	}

	showconfig();
	var page = 'status';
	if (showlastpage) {
		page = getCookie('easyconfig_page');
		if (page == '' || page == 'logout') {
			page = 'status';
		}
	}

	var clearId = null;
	function waitForConfig(callback, page) {
		clearId = window.setInterval(function() {
			if (typeof config != 'undefined' && typeof config.system_hostname != 'undefined') {
				callback(page);
			}
		}, 100, page);
	}

	function readyConfig(page) {
		clearInterval(clearId);
		setDisplay('div_login', false);
		setValue('system_password', '');
		setDisplay('div_content', true);
		if (page == 'config') {
			setDisplay('div_config', true);
		} else {
			btn_pages(page);
		}
	}
	waitForConfig(readyConfig, page);
}

function logout() {
	ubus('session', 'destroy', {}, function(data) {
		setCookie('easyconfig_token', '', -1);
		setCookie('easyconfig_page', '', -1);
		if (currentSession.expiresTimeoutId) { clearTimeout(currentSession.expiresTimeoutId); }
		document.getElementById('system_password').focus();
		location.reload();
	}, function(status) {
		showMsg('Błąd wylogowania!', true);
		setTimeout(function(){ closeMsg(); }, 3000);
	}, true);
}

/*****************************************************************************/

function findClosestChannel(findmin, channel, wlan_channels) {
	if (wlan_channels.hasOwnProperty(channel)) {
		return channel;
	}

	var closestValue = 0;
	for (var t in wlan_channels) {
		if (findmin) {
			if (t > channel) {
				closestValue = t;
				break;
			}
		} else {
			if (t < channel) {
				closestValue = t;
			} else {
				break;
			}
		}
	}
	return closestValue;
}

function showChannelRange(current_channels) {
	if (config) {
		current_channels = current_channels.filter((value, index, self) =>
			index === self.findIndex((t) => (
				t.channel === value.channel && t.min === value.min && t.max === value.max && t.phy === value.phy
			))
		)
		var t = '';
		var sorted = sortJSON(current_channels, 'channel', 'asc');
		for (var idx = 0; idx < sorted.length; idx++) {
			var o = sorted[idx];
			for (var idx1 = 0; idx1 < (config.wlan_devices).length; idx1++) {
				if (config[config.wlan_devices[idx1]].wlan_phy == o.phy) {
					var wlan_channels = config[config.wlan_devices[idx1]].wlan_channels;
					o.min = findClosestChannel(true, o.min, wlan_channels);
					o.max = findClosestChannel(false, o.max, wlan_channels);
					break;
				}
			}
			if (t != '') { t += '<br>'; }
			t += o.channel + ' (' + o.min + ' - ' + o.max;
			if (o.width) { t += ', ' + o.width + ' MHz'; }
			t += ')';
		}
		setValue('wlan_current_channels', t == '' ? '-' : t);
	}
}

var wandesc = [];
wandesc['none'] = 'Brak';
wandesc['dhcp'] = 'Port WAN (DHCP)';
wandesc['static'] = 'Port WAN (Statyczny IP)';
wandesc['pppoe'] = 'PPPoE';
wandesc['3g'] = 'Modem komórkowy (RAS)';
wandesc['mbim'] = 'Modem komórkowy (MBIM)';
wandesc['modemmanager'] = 'Modem komórkowy';
wandesc['ncm'] = 'Modem komórkowy (NCM)';
wandesc['qmi'] = 'Modem komórkowy (QMI)';
wandesc['dhcp_rndis'] = 'Modem komórkowy (HiLink lub RNDIS)';
wandesc['xmm'] = 'Modem komórkowy Fibocom L850/L860/FM350';
wandesc['-'] = ' ';
wandesc['detect'] = 'Wykryj...';

function setEncryption(element, is6, encryption) {
	var enc = [];
	if (is6) {
		if (config.services.sae) {
			enc['owe'] = 'OWE';
			enc['sae'] = 'WPA3 Personal';
		} else {
			// Missing sae?
			enc['none'] = 'Brak';
		}
	} else {
		enc['none'] = 'Brak';
		enc['psk'] = 'WPA Personal';
		enc['psk2'] = 'WPA2 Personal';
		if (config.services.sae) {
			if (config.revision >= 33102) { enc['sae-compat'] = 'WPA2-PSK/WPA3-SAE Compatibility Mode'; }
			enc['sae-mixed'] = 'WPA2/WPA3 Personal';
			enc['sae'] = 'WPA3 Personal';
		}
	}

	var select = removeOptions(element);
	for (var propt in enc) {
		addOption(select, propt, enc[propt]);
	}
	setValue(element, encryption);
}

function showconfig() {
	ubus_call('easyconfig', 'config', {}, function(data) {
		config = data;

		setDisplay('menu_networks', config.devicesection);

		// wan
		var e = removeOptions('wan_proto');
		var arr = config.wan_protos;
		arr.push('-');
		arr.push('detect');
		for (var idx = 0; idx < arr.length; idx++) {
			addOption(e, arr[idx], wandesc[arr[idx]], arr[idx] == '-' ? { disabled: true } : null);
		}
		if (!(config.wan_proto in wandesc)) {
			addOption(e, 'unknown', 'Nieobsługiwany (' + config.wan_proto + ')');
		}

		e = removeOptions('wan_device');
		var arr = config.wan_devices;
		for (var idx = 0; idx < arr.length; idx++) {
			addOption(e, arr[idx], arr[idx]);
		}

		e = removeOptions('modemsettings_modem_device');
		addOption(e, '', 'Automatyczne wykrywanie');
		for (var idx = 0; idx < arr.length; idx++) {
			addOption(e, arr[idx], arr[idx]);
		}

		e = removeOptions('wan_device_rndis');
		var arr = config.wan_ifnames_rndis;
		for (var idx = 0; idx < arr.length; idx++) {
			addOption(e, arr[idx], arr[idx]);
		}

		e = removeOptions('wan_device_mm');
		var arr = config.wan_devices_mm;
		for (var idx = 0; idx < arr.length; idx++) {
			addOption(e, arr[idx][0], arr[idx][1] + ' ' + arr[idx][2]);
		}

		e = removeOptions('wan_dns');
		var sorteddns = [];
		sorteddns = sortJSON(defDns, 'id', 'asc');
		sorteddns = [{"id":1,"ip":["isp"],"name":"Otrzymane od dostawcy","url":""},{"id":2,"ip":["custom"],"name":"Inne","url":""}].concat(sorteddns);
		if (config.services.stubby) {
			sorteddns = [{"id":3,"ip":["stubby"],"name":"DNS over TLS","url":""}].concat(sorteddns);
		}
		for (var idx = 0; idx < sorteddns.length; idx++) {
			addOption(e, (sorteddns[idx].ip).sort(), sorteddns[idx].name, { 'data-url': sorteddns[idx].url });
		}

		setValue('wan_ipaddr', config.wan_ipaddr);
		setValue('wan_netmask', config.wan_netmask);
		setValue('wan_gateway', config.wan_gateway);
		setValue('wan_vlan', config.wan_vlan.vid)
		setValue('wan_macaddr', config.wan_macaddr.macaddr);
		setValue('wan_apn', config.wan_apn);
		setValue('wan_device', config.wan_device);
		setValue('wan_device_rndis', config.wan_device);
		setValue('wan_device_mm', config.wan_device);
		setValue('wan_pincode', config.wan_pincode);
		setValue('wan_dns1', (config.wan_dns.length > 0 ? config.wan_dns[0] : ''));
		setValue('wan_dns2', (config.wan_dns.length > 1 ? config.wan_dns[1] : ''));
		setValue('wan_proto', (config.wan_proto in wandesc) ? config.wan_proto : 'unknown');
		setValue('wan_username', config.wan_username);
		setValue('wan_password', config.wan_password);
		var keepalive = (config.wan_keepalive).split(' ');
		if (keepalive.length == 2) {
			setValue('wan_lcpef', parseInt(keepalive[0]));
			setValue('wan_lcpei', parseInt(keepalive[1]));
		} else {
			setValue('wan_lcpef', '');
			setValue('wan_lcpei', '');
		}
		setValue('wan_waninlan', config.wan_waninlan);
		if (config.wan_proto == 'dhcp') {
			if (config.wan_ifnames_rndis.includes(config.wan_ifname)) {
				setValue('wan_proto', 'dhcp_rndis');
			}
		}
		enableWan(getValue('wan_proto'));
		setValue('wan_modem_mode', config.wan_modem_mode);
		setValue('wan_metered', config.wan_metered);
		setValue('wan_lanto', config.wan_lanto != '');
		setDisplay('div_wan_lanto_status', config.wan_lanto == '');

		// lan
		setValue('lan_ipaddr', config.lan_ipaddr);
		setValue('lan_dhcp_enabled', config.lan_dhcp_enabled);
		setValue('lan_forcedns', config.lan_forcedns);
		setValue('dhcp_logqueries', config.dhcp_logqueries);
		setDisplay('menu_queries', config.dhcp_logqueries);

		// wlan
		showChannelRange(config.wlan_current_channels);

		var is_radio2 = false;
		var is_radio5 = false;
		var is_radio6 = false;

		setValue('div_radio_content', '');
		var radios = config.wlan_devices;
		for (var i = 0; i < radios.length; i++) {
			is_radio2 = false;
			is_radio5 = false;
			is_radio6 = false;

			var html = ('<div>' + document.getElementById('div_radio_template').innerHTML + '</div>').replaceAll('_idx', '_' + i);
			document.getElementById('div_radio_content').insertAdjacentHTML('beforeend', html);
			setDisplay('wlan_copy_link_' + i, i > 0, 'inline-block');

			var select = removeOptions('wlan_channel_' + i);
			var obj = config[radios[i]].wlan_channels;
			addOption(select, '0', 'automatycznie');
			for (var propt in obj) {
				addOption(select, propt, propt + ' (' + obj[propt][1] + ' dBm)' + (obj[propt][2] ? ' DFS' : ''));
				switch (freq2band(obj[propt][0])) {
					case 2:
						is_radio2 = true;
						break;
					case 5:
						is_radio5 = true;
						break;
					case 6:
						is_radio6 = true;
						break;
				}
			}

			var wifidesc1 = '';
			var wifidesc2 = [];
			if ((config[radios[i]].wlan_hwmode).includes('n')) { wifidesc1 = ' 4, ' + config[radios[i]].wlan_hwmode + ','; }
			if ((config[radios[i]].wlan_hwmode).includes('ac')) { wifidesc1 = ' 5, ' + config[radios[i]].wlan_hwmode + ','; }
			if ((config[radios[i]].wlan_hwmode).includes('ax')) { wifidesc1 = ' 6, ' + config[radios[i]].wlan_hwmode + ','; }
			if ((config[radios[i]].wlan_hwmode).includes('be')) { wifidesc1 = ' 7, ' + config[radios[i]].wlan_hwmode + ','; }
			if (is_radio2) {
				wifidesc2.push('2.4');
				config[radios[i]]['is6'] = false;
			}
			if (is_radio5) {
				wifidesc2.push('5');
				config[radios[i]]['is6'] = false;
			}
			if (is_radio6) {
				wifidesc2.push('6');
				config[radios[i]]['is6'] = true;
			}
			config[radios[i]]['description'] = 'Wi-Fi' + wifidesc1 + (wifidesc2.length > 0 ? ' ' + wifidesc2.sort().join('/') + ' GHz' : '');
			setValue('radio_' + i, config[radios[i]]['description']);

			setValue('wlan_enabled_' + i, (config[radios[i]].wlan_disabled != 1));
			setValue('wlan_channel_' + i, config[radios[i]].wlan_channel);
			enableWlanTXPower(config[radios[i]].wlan_channel, '_' + i);
			var txpower;
			if (config[radios[i]].wlan_txpower == '' || config[radios[i]].wlan_channel == 0) {
				txpower = 100;
			} else {
				var maxtxpower = config[radios[i]].wlan_channels[config[radios[i]].wlan_channel][1];
				txpower = -1;
				var power20 = Math.round(20 * maxtxpower / 100);
				var power40 = Math.round(40 * maxtxpower / 100);
				var power60 = Math.round(60 * maxtxpower / 100);
				var power80 = Math.round(80 * maxtxpower / 100);
				var power100 = Math.round(100 * maxtxpower / 100);
				switch (parseInt(config[radios[i]].wlan_txpower)) {
					case power20:
						txpower = 20;
						break;
					case power40:
						txpower = 40;
						break;
					case power60:
						txpower = 60;
						break;
					case power80:
						txpower = 80;
						break;
					case power100:
						txpower = 100;
						break;
				}
				if (txpower == -1) {
					var curtxpower = config[radios[i]].wlan_txpower * 100 / maxtxpower;
					txpower = 20;
					if (curtxpower > 20) { txpower = 40; }
					if (curtxpower > 40) { txpower = 60; }
					if (curtxpower > 60) { txpower = 80; }
					if (curtxpower > 80) { txpower = 100; }
				}
			}
			setValue('wlan_txpower_' + i, txpower);
			setValue('wlan_ssid_' + i, config[radios[i]].wlan_ssid);
			setEncryption('wlan_encryption_' + i, config[radios[i]].is6, config[radios[i]].wlan_encryption);
			setValue('wlan_key_' + i, config[radios[i]].wlan_key);
			enableWlanEncryption('', config[radios[i]].wlan_encryption, '_' + i);
			setValue('wlan_isolate_' + i, config[radios[i]].wlan_isolate == 1);
			setValue('wlan_hidden_' + i, config[radios[i]].wlan_hidden == 1);
			if (config.revision >= 20293 && (config[radios[i]].wlan_macaddr === 'random' || config[radios[i]].wlan_macaddr === '')) {
				setValue('wlan_macaddr_' + i, config[radios[i]].wlan_macaddr === 'random');
				setDisplay('div_wlan_macaddr_' + i, true);
			} else {
				setDisplay('div_wlan_macaddr_' + i, false);
			}
		}

		if (!is_radio2 && !is_radio5 && !is_radio6) {
			setDisplay('menu_wlan', false);
			setDisplay('div_status_wlan', false);
			setDisplay('div_nightmode_wlan', false);
		}

		// system
		setValue('system_hostname_label', config.system_hostname);
		setValue('system_hostname', config.system_hostname);
		document.title = config.system_hostname;
		setDisplay('div_restore', config.services.cgiio);

		// firewall
		setValue('firewall_dmz', config.firewall_dmz);

		// stat
		if (config.services.statistics.enabled != -1) {
			setValue('stat_enabled', (config.services.statistics.enabled == 1));
		}
		setDisplay('div_stat', (config.services.statistics.enabled != -1));

		// vpn
		setDisplay('menu_vpn', (config.services.vpn).length > 0);

		// nightmode / sunwait
		setDisplay('div_nightmode_led_auto', config.services.sunwait);
		setDisplay('btn_nightmode_locationfromgps', config.services.gps, 'inline-block');

		// modembands
		setDisplay('link_modembands4g', config.services.modemband4g);
		setDisplay('link_modembands5gnsa', config.services.modemband5gnsa);
		setDisplay('link_modembands5gsa', config.services.modemband5gsa);

		// gps
		setDisplay('menu_gps', config.services.gps);

		// wol
		setDisplay('menu_wol', config.services.wol);

		// luci
		setDisplay('menu_luci', config.services.luci);

		setDisplay('div_wan_diagnostics', config.services.pingraw);

		// button
		if (config.button.code != '') {
			select = removeOptions('system_button');
			addOption(select, 'none', 'Brak akcji');
			addOption(select, 'leds', 'Włącz/wyłącz diody LED');
			if (is_radio2 || is_radio5 || is_radio6) {
				addOption(select, 'rfkill', 'Włącz/wyłącz Wi-Fi');
				addOption(select, 'wifitoggle', 'Włącz/wyłącz Wi-Fi sieci dodatkowych');
				if (config.services.wpsscript) {
					addOption(select, 'wps', 'Uruchom WPS (Wi-Fi Protected Setup)');
				}
			}
			if (config.services.wol) {
				addOption(select, 'wol', 'Wybudzenie przez Wake on LAN');
			}
			if ((config.services.vpn).length > 0) {
				addOption(select, 'vpn', 'Włącz/wyłącz VPN');
			}
			addOption(select, 'killswitch', 'Włącz/wyłącz dostęp z sieci lokalnej (killswitch)');
			setValue('system_button_name', config.button.name);
			setValue('system_button', config.button.action);
		}
		setDisplay('div_button', config.button.code != '');

		// button reset
		if (config.button_reset != -1) {
			setValue('system_button_reset', (config.button_reset == 1));
		}
		setDisplay('div_button_reset', (config.button_reset != -1));

		setValue('datarec_period', config.datarec_period);
		setValue('firewall_flowoffloading', config.services.flowoffloading);

		// description
		setValue('system_notes', (config.notes).replace(/\\n/g, '\n'));
		setValue('system_notes_showprelogin', config.notes_showprelogin == '1');
	});
}

function copywireless(prefix, idx) {
	var previdx = parseInt(idx.replace('_', '')) - 1;
	setValue(prefix + 'wlan_enabled' + idx, getValue(prefix + 'wlan_enabled_' + previdx));
	setValue(prefix + 'wlan_ssid' + idx, getValue(prefix + 'wlan_ssid_' + previdx));
	setValue(prefix + 'wlan_encryption' + idx, getValue(prefix + 'wlan_encryption_' + previdx));
	setValue(prefix + 'wlan_key' + idx, getValue(prefix + 'wlan_key_' + previdx));
	setValue(prefix + 'wlan_isolate' + idx, getValue(prefix + 'wlan_isolate_' + previdx));
	setValue(prefix + 'wlan_hidden' + idx, getValue(prefix + 'wlan_hidden_' + previdx));
	setValue(prefix + 'wlan_macaddr' + idx, getValue(prefix + 'wlan_macaddr_' + previdx));
	enableWlanEncryption(prefix, getValue(prefix + 'wlan_encryption_' + previdx), idx);
}

function qrEscape(s) {
	if (s == null)
		return '';
	return String(s).replace(/([\\;,:"])/g, '\\$1');
}

function qr(prefix, idx) {
	var idx = parseInt(idx.replace('_', ''));
	var ssid = getValue(prefix + 'wlan_ssid_' + idx);
	if (!ssid) {
		showMsg('Brak nazwy sieci Wi-Fi', true);
		return;
	}
	var key = getValue(prefix + 'wlan_key_' + idx);
	var encryption = 'nopass';
	switch (getValue(prefix + 'wlan_encryption_' + idx)) {
		case 'psk':
		case 'psk2':
			encryption = 'WPA';
			break;
		case 'sae':
		case 'sae-mixed':
			encryption = 'SAE';
			break;
		default:
			encryption = 'nopass';
			key = 'nokey';
	}
	var hidden = getValue(prefix + 'wlan_hidden_' + idx) ? 'true' : 'false';
	var data = 'WIFI:T:' + encryption + ';S:' + qrEscape(ssid) + ';P:' + qrEscape(key) + ';H:' + hidden + ';';

	var options = {
		pixelSize: 8,
		margin: 1,
		ecLevel: 'M',
		whiteColor: 'white',
		blackColor: 'black'
	};
	var svg = renderQRSVG(data, options);

	showMsg('<div class="row">' +
		'<div class="col-xs-12 text-center space">Zeskanuj kod QR aby połączyć się z siecią Wi-Fi<br>' + ssid + '</div>' +
		'<div class="col-xs-12 text-center">' + svg.trim() + '</div>' +
		'</div>', false);
}

function saveconfig() {
	var cmd = [];

	var wan_type = getValue('wan_proto');

	// wan
	if (wan_type != 'unknown') {
		cmd.push('uci set network.wan=interface');
		cmd.push('uci -q del network.wan.ifname');
		cmd.push('uci -q del network.wan.ipaddr');
		cmd.push('uci -q del network.wan.netmask');
		cmd.push('uci -q del network.wan.gateway');
		cmd.push('uci -q del network.wan.apn');
		cmd.push('uci -q del network.wan.device');
		cmd.push('uci -q del network.wan.pincode');
		cmd.push('uci -q del network.wan.proto');
		cmd.push('uci -q del network.wan.service');
		cmd.push('uci -q del network.wan.modes');
		cmd.push('uci -q del network.wan.mode');
		cmd.push('uci -q del network.wan.username');
		cmd.push('uci -q del network.wan.password');
		cmd.push('uci -q del network.wan.keepalive');

		var use_dns = getValue('wan_dns');
		var use_wanport = true;

		if (wan_type == 'none') {
			use_dns = 'none';
		}
		if (wan_type == 'static') {
			if (checkField('wan_ipaddr', validateIP)) {return;}
			if (checkField('wan_gateway', validateIP)) {return;}
			cleanError('wan_ipaddr');
			if (checkIpType(getValue('wan_ipaddr'), getValue('wan_netmask')) != 1) {
				proofreadText(document.getElementById('wan_ipaddr'), function(text){ return 0; }, 1);
				showMsg('Błąd w polu ' + getLabelText('wan_ipaddr') + '<br><br>Adres IP jest spoza zakresu adresacji sieci', true);
				return;
			}
			if (config.devicesection) {
				cmd.push('uci set network.wan.device=' + config.wan_ifname_default);
			} else {
				cmd.push('uci set network.wan.ifname=' + config.wan_ifname_default);
			}
			if (config.cidrnotation) {
				cmd.push('uci -q del network.wan.ipaddr');
				cmd.push('uci add_list network.wan.ipaddr="' + getValue('wan_ipaddr') + '/' + maskToCidr(getValue('wan_netmask')) + '"');
			} else {
				cmd.push('uci set network.wan.ipaddr=' + getValue('wan_ipaddr'));
				cmd.push('uci set network.wan.netmask=' + getValue('wan_netmask'));
			}
			cmd.push('uci set network.wan.gateway=' + getValue('wan_gateway'));
			use_dns = 'custom';
			use_wanport = false;
		}
		if (wan_type == 'pppoe') {
			if (config.devicesection) {
				cmd.push('uci set network.wan.device=' + config.wan_ifname_default);
			} else {
				cmd.push('uci set network.wan.ifname=' + config.wan_ifname_default);
			}
			cmd.push('uci set network.wan.username="' + escapeShell(getValue('wan_username')) + '"');
			cmd.push('uci set network.wan.password="' + escapeShell(getValue('wan_password')) + '"');
			var lcpef = getValue('wan_lcpef');
			if (validateNumericRange(lcpef, 0, 999) > 1) {
				showMsg('Błąd w polu ' + getLabelText('wan_lcpef'), true);
				return;
			}
			var lcpei = getValue('wan_lcpei');
			if (validateNumericRange(lcpei, 1, 999) > 1) {
				showMsg('Błąd w polu ' + getLabelText('wan_lcpei'), true);
				return;
			}
			if (lcpef && lcpei) {
				cmd.push('uci set network.wan.keepalive="' + lcpef + ' ' + lcpei + '"');
			}
			use_wanport = false;
		}
		if (wan_type == '3g' || wan_type == 'mbim' || wan_type == 'modemmanager' || wan_type == 'ncm' || wan_type == 'qmi' || wan_type == 'xmm') {
			cmd.push('uci set network.wan.apn="' + getValue('wan_apn') + '"');
			cmd.push('uci set network.wan.device="' + getValue('wan_device' + (wan_type == 'modemmanager' ? '_mm' : '')) + '"');
			cmd.push('uci set network.wan.pincode=' + getValue('wan_pincode'));
		}
		if (wan_type == '3g') {
			cmd.push('uci set network.wan.service="' + getValue('wan_modem_mode') + '"');
		}
		if (wan_type == 'ncm') {
			cmd.push('uci set network.wan.mode="' + getValue('wan_modem_mode') + '"');
		}
		if (wan_type == 'qmi') {
			cmd.push('uci set network.wan.modes="' + getValue('wan_modem_mode') + '"');
			if (config.wan_proto != wan_type || config.wan_device != getValue('wan_device') || config.wan_apn != getValue('wan_apn')) {
				cmd.push('rm /var/state/easyconfig_modem 2>/dev/null');
				cmd.push('easyconfig_setapn.sh');
			}
		}
		if (wan_type == 'dhcp') {
			if (config.devicesection) {
				cmd.push('uci set network.wan.device=' + config.wan_ifname_default);
			} else {
				cmd.push('uci set network.wan.ifname=' + config.wan_ifname_default);
			}
			use_wanport = false;
		}
		if (wan_type == 'dhcp_rndis') {
			if (config.devicesection) {
				cmd.push('uci set network.wan.device=' + getValue('wan_device_rndis'));
			} else {
				cmd.push('uci set network.wan.ifname=' + getValue('wan_device_rndis'));
			}
			wan_type = 'dhcp';
		}
		cmd.push('uci set network.wan.proto=' + wan_type);
		config.wan_proto = wan_type;

		if (wan_type == 'static' || wan_type == 'dhcp') {
			if (checkFieldAllowEmpty('wan_macaddr', validateMAC)) { return; }
			var wan_macaddr_section = config.wan_macaddr.section;
			if (getValue('wan_macaddr') == '') {
				if (config.wan_macaddr.orig != '') {
					if (wan_macaddr_section == '') {
						cmd.push('uci add network device');
						wan_macaddr_section = '@device[-1]';
						cmd.push('uci set network.' + wan_macaddr_section + '.name=' + config.wan_ifname_default);
					}
					cmd.push('uci set network.' + wan_macaddr_section + '.macaddr="' + config.wan_macaddr.orig + '"');
				} else {
					if (config.wan_macaddr.section != '') {
						cmd.push('uci -q del network.' + wan_macaddr_section + '.macaddr');
					}
				}
			} else {
				if (wan_macaddr_section == '') {
					cmd.push('uci add network device');
					wan_macaddr_section = '@device[-1]';
					cmd.push('uci set network.' + wan_macaddr_section + '.name=' + config.wan_ifname_default);
				}
				cmd.push('uci set network.' + wan_macaddr_section + '.macaddr="' + getValue('wan_macaddr') + '"');
			}
		}

		if (config.wan_ifname_default !== '') {
			if (config.devicesection) {
				if (!config.swconfig && (wan_type == 'static' || wan_type == 'dhcp' || wan_type == 'pppoe')) {
					var vlan = getValue('wan_vlan');
					if (vlan != '') {
						if (validateNumericRange(vlan, 2, 4094) != 0) {
							showMsg('Błąd w polu ' + getLabelText('wan_vlan'), true);
							return;
						}
					}
					var e = document.getElementById('wan_vlan');
					e.style.color = null;
					removeClasses(e.closest('div'), [ 'has-error' ]);
					var wan_vlan_section = config.wan_vlan.section;
					if (vlan == '') {
						if (wan_vlan_section != '') {
							cmd.push('uci -q del network.' + wan_vlan_section);
						}
						cmd.push('uci set network.wan.device=' + config.wan_ifname_default);
					} else {
						if (wan_vlan_section == '') {
							cmd.push('uci add network device');
							wan_vlan_section = '@device[-1]';
							cmd.push('uci set network.' + wan_vlan_section + '.type=80211q');
							cmd.push('uci set network.' + wan_vlan_section + '.ifname=' + config.wan_ifname_default);
						}
						cmd.push('uci set network.' + wan_vlan_section + '.name=' + config.wan_ifname_default + '.' + vlan);
						cmd.push('uci set network.' + wan_vlan_section + '.vid=' + vlan);
						cmd.push('uci set network.wan.device=' + config.wan_ifname_default + '.' + vlan);
					}

				}
				cmd.push('for SEC in $(uci show network | awk -F[.=] \'/=device$/{print $2}\'); do');
				cmd.push(' [ "x$(uci -q get network.${SEC}.type)" = "xbridge" ] || continue');
				cmd.push(' uci -q del_list network.${SEC}.ports=' + config.wan_ifname_default);
				cmd.push('done');
				if (config.lan_bridge_section) {
					if (use_wanport && getValue('wan_waninlan')) {
						cmd.push('uci add_list network.' + config.lan_bridge_section + '.ports=' + config.wan_ifname_default);
					}
				}
			} else {
				cmd.push('T=$(uci -q get network.lan.ifname | sed \'s|' + config.wan_ifname_default + '||\' | xargs)');
				if (use_wanport && getValue('wan_waninlan')) {
					cmd.push('uci set network.lan.ifname="$T ' + config.wan_ifname_default + '"');
				} else {
					cmd.push('uci set network.lan.ifname="$T"');
				}
			}
		}

		if (wan_type == 'none') {
			cmd.push('uci -q del firewall.dmz');
		}

		cmd.push('uci -q del_list dhcp.lan.dhcp_option=\'43,ANDROID_METERED\'');
		if (getValue('wan_metered')) {
			cmd.push('uci add_list dhcp.lan.dhcp_option=\'43,ANDROID_METERED\'');
		}

		if (getValue('wan_lanto')) {
			if (config.wan_lanto == '') {
				cmd.push('uci add firewall forwarding');
				cmd.push('uci set firewall.@forwarding[-1].src=lan');
				cmd.push('uci set firewall.@forwarding[-1].dest=wan');
			}
		} else {
			if (config.wan_lanto != '') {
				cmd.push('uci -q del firewall.' + config.wan_lanto);
			}
		}

		// dns
		cmd.push('uci -q del dhcp.@dnsmasq[0].noresolv');
		cmd.push('uci -q del dhcp.@dnsmasq[0].server');
		cmd.push('uci -q del network.wan.dns');
		cmd.push('uci -q del network.wan.peerdns');
		if (use_dns != 'none') {
			var t = [];
			if (use_dns == 'stubby') {
				t.push('127.0.0.1');
				cmd.push('IP=$(uci -q -d, get stubby.global.listen_address | awk -F, \'{for(i=1;i<=NF;i++)if($i~/.*\\..*\\..*\\..*@/){gsub("@", "#"); print $i; break}}\')');
				cmd.push('if [ -n "$IP" ]; then');
				cmd.push(' uci add_list dhcp.@dnsmasq[0].server="$IP"');
				cmd.push(' /etc/init.d/stubby enable');
				cmd.push(' /etc/init.d/stubby start');
				cmd.push(' uci set dhcp.@dnsmasq[0].noresolv=1');
				cmd.push('fi');
			} else if (use_dns == 'custom') {
				if (checkFieldAllowEmpty('wan_dns1', validateIP)) {return;}
				if (checkFieldAllowEmpty('wan_dns2', validateIP)) {return;}
				if (getValue('wan_dns1') != '') { t.push(getValue('wan_dns1')); }
				if (getValue('wan_dns2') != '') { t.push(getValue('wan_dns2')); }
			} else if (use_dns == 'isp') {
				t = [];
			} else {
				t = use_dns.split(',');
			}
			if (t.length > 0) {
				cmd.push('uci set network.wan.peerdns=0');
				t.forEach(function(address) {
					cmd.push('uci add_list network.wan.dns="' + address + '"');
				});
			}
		}

		// firewall
		if (checkFieldAllowEmpty('firewall_dmz', validateIP)) { return; }

		var firewall_dmz = getValue('firewall_dmz');
		if (firewall_dmz == '') {
			cmd.push('uci -q del firewall.dmz');
		} else {
			cleanError('firewall_dmz');
			if (checkIpInLanSubnet(getValue('lan_ipaddr'), config.lan_netmask, firewall_dmz) != 1) {
				proofreadText(document.getElementById('firewall_dmz'), function(text){ return 0; }, 1);
				showMsg('Błąd w polu ' + getLabelText('firewall_dmz') + '<br><br>Adres IP jest spoza zakresu adresacji sieci lokalnej', true);
				return;
			}
			cmd.push('uci set firewall.dmz=redirect');
			cmd.push('uci set firewall.dmz.name=DMZ');
			cmd.push('uci set firewall.dmz.src=wan');
			cmd.push('uci set firewall.dmz.proto=all');
			cmd.push('uci set firewall.dmz.dest_ip=' + firewall_dmz);
			cmd.push('uci set firewall.dmz.dest=lan');
		}
	}

	// lan
	if (checkField('lan_ipaddr', validateIP)) {return;}
	cleanError('lan_ipaddr');
	if (checkIpType(getValue('lan_ipaddr'), config.lan_netmask) != 1) {
		proofreadText(document.getElementById('lan_ipaddr'), function(text){ return 0; }, 1);
		showMsg('Błąd w polu ' + getLabelText('lan_ipaddr') + '<br><br>Adres IP jest spoza zakresu adresacji sieci', true);
		return;
	}
	if (config.cidrnotation) {
		cmd.push('uci -q del network.lan.ipaddr');
		cmd.push('uci add_list network.lan.ipaddr="' + getValue('lan_ipaddr') + '/' + maskToCidr(config.lan_netmask) + '"');
	} else {
		cmd.push('uci set network.lan.ipaddr=' + getValue('lan_ipaddr'));
		cmd.push('uci set network.lan.netmask=' + config.lan_netmask);
	}

	if (getValue("lan_dhcp_enabled")) {
		cmd.push('uci -q del dhcp.lan.ignore');
	} else {
		cmd.push('uci set dhcp.lan.ignore=1');
	}

	if (getValue('lan_forcedns')) {
		cmd.push('uci set firewall.dns_53_redirect=redirect');
		cmd.push('uci set firewall.dns_53_redirect.name="Adblock DNS, port 53"');
		cmd.push('uci set firewall.dns_53_redirect.src=lan');
		cmd.push('uci set firewall.dns_53_redirect.proto="tcp udp"');
		cmd.push('uci set firewall.dns_53_redirect.src_dport=53');
		cmd.push('uci set firewall.dns_53_redirect.dest_port=53');
		cmd.push('uci set firewall.dns_53_redirect.target=DNAT');
		cmd.push('uci set firewall.dns_53_redirect.family=any');
	} else {
		cmd.push('uci -q del firewall.dns_53_redirect');
	}

	if (getValue('dhcp_logqueries')) {
		cmd.push('uci set dhcp.@dnsmasq[0].logqueries=1');
		setDisplay('menu_queries', true);
	} else {
		cmd.push('uci -q del dhcp.@dnsmasq[0].logqueries');
		setDisplay('menu_queries', false);
	}

	// wlan
	var wlan_restart_required = false;

	var radios = config.wlan_devices;
	for (var i = 0; i < radios.length; i++) {
		var section = config[radios[i]].wlan_section;

		if (section == '') {
			wlan_restart_required = true;
			cmd.push('uci set wireless.lan_' + radios[i] + '=wifi-iface');
			section = 'lan_' + radios[i];
			config[radios[i]].wlan_section = section;
			cmd.push('uci set wireless.' + section + '.device=' + radios[i]);
		}

		cmd.push('uci -q del wireless.' + radios[i] + '.disabled');
		if (getValue('wlan_enabled_' + i)) {
			if (config[radios[i]].wlan_disabled == 1) {
				wlan_restart_required = true;
			}
			cmd.push('uci -q del wireless.' + section + '.disabled');
		} else {
			if (config[radios[i]].wlan_disabled != 1) {
				wlan_restart_required = true;
			}
			cmd.push('uci set wireless.' + section + '.disabled=1');
		}

		var wlan_channel = getValue('wlan_channel_' + i);
		if (config[radios[i]].wlan_channel != wlan_channel) {
			wlan_restart_required = true;
		}
		cmd.push('uci set wireless.' + radios[i] + '.channel=' + wlan_channel);
		if (wlan_channel > 0) {
			var band = freq2band(config[radios[i]].wlan_channels[wlan_channel][0]);
			if (config[radios[i]].wlan_band != '') {
				cmd.push('uci set wireless.' + radios[i] + '.band=' + band + 'g');
			} else {
				cmd.push('uci set wireless.' + radios[i] + '.hwmode=11' + (band == 2 ? 'g' : 'a'));
			}
		}
		if (wlan_channel > 0) {
			var txpower = getValue('wlan_txpower_' + i);
			var maxtxpower = config[radios[i]].wlan_channels[wlan_channel][1];
			var curtxpower = Math.round(txpower * maxtxpower / 100);
			if (config[radios[i]].wlan_txpower != curtxpower) {
				wlan_restart_required = true;
			}
			cmd.push('uci set wireless.' + radios[i] + '.txpower=' + curtxpower);
		} else {
			cmd.push('uci -q del wireless.' + radios[i] + '.txpower');
		}
		var wlan_ssid = getValue('wlan_ssid_' + i);
		if (wlan_ssid == '') {
			showMsg('Błąd w polu ' + getLabelText('wlan_ssid_' + i) + ' dla ' + getValue('radio_' + i), true);
			return;
		}
		if (validateBytesLengthRange(wlan_ssid, 1, 32) != 0) {
			showMsg('Błąd w polu ' + getLabelText('wlan_ssid_' + i) + ' dla ' + getValue('radio_' + i) + '<br><br>Nazwa Wi-Fi nie może być dłuższa niż 32 bajty<br>Niektóre znaki (np. polskie litery lub emoji) zajmują więcej niż 1 bajt', true);
			return;
		}
		if (config[radios[i]].wlan_ssid != wlan_ssid) {
			wlan_restart_required = true;
		}
		cmd.push('uci set wireless.' + section + '.ssid="' + escapeShell(wlan_ssid) + '"');
		var wlan_encryption = getValue('wlan_encryption_' + i);
		if (config[radios[i]].wlan_encryption != wlan_encryption) {
			wlan_restart_required = true;
		}
		cmd.push('uci set wireless.' + section + '.encryption="' + wlan_encryption + '"');
		var wlan_key = getValue('wlan_key_' + i);
		if (wlan_encryption != 'none') {
			if (wlan_key.length < 8) {
				showMsg('Błąd w polu ' + getLabelText('wlan_key_' + i) + ' dla ' + getValue('radio_' + i) + '<br><br>Hasło do Wi-Fi musi mieć co najmniej 8 znaków', true);
				return;
			}
		}
		if (config[radios[i]].wlan_key != wlan_key) {
			wlan_restart_required = true;
		}
		cmd.push('uci set wireless.' + section + '.key="' + escapeShell(wlan_key) + '"');

		if (getValue('wlan_isolate_' + i)) {
			if (config[radios[i]].wlan_isolate == 0) {
				wlan_restart_required = true;
			}
			cmd.push('uci set wireless.' + section + '.isolate=1');
		} else {
			if (config[radios[i]].wlan_isolate != 0) {
				wlan_restart_required = true;
			}
			cmd.push('uci -q del wireless.' + section + '.isolate');
		}

		if (getValue('wlan_hidden_' + i)) {
			if (config[radios[i]].wlan_hidden == 0) {
				wlan_restart_required = true;
			}
			cmd.push('uci set wireless.' + section + '.hidden=1');
		} else {
			if (config[radios[i]].wlan_hidden != 0) {
				wlan_restart_required = true;
			}
			cmd.push('uci -q del wireless.' + section + '.hidden');
		}

		if (config.revision >= 20293 && (config[radios[i]].wlan_macaddr === 'random' || config[radios[i]].wlan_macaddr === '')) {
			if (getValue('wlan_macaddr_' + i)) {
				if (config[radios[i]].wlan_macaddr != 'random') {
					wlan_restart_required = true;
				}
				cmd.push('uci set wireless.' + section + '.macaddr=random');
			} else {
				if (config[radios[i]].wlan_macaddr == 'random') {
					wlan_restart_required = true;
				}
				cmd.push('uci -q del wireless.' + section + '.macaddr');
			}
		}

		if (wlan_restart_required) {
			cmd.push('uci set wireless.' + section + '.mode=ap');
			cmd.push('uci set wireless.' + section + '.network=lan');
		}
	}

	// system
	var system_hostname = getValue('system_hostname');
	if (checkField('system_hostname', validateHost)) { return; }

	cmd.push('uci set system.@system[0].hostname="' + system_hostname + '"');
	setValue('system_hostname_label', system_hostname);
	document.title = system_hostname;

	// stat
	if (config.services.statistics.enabled != -1) {
		if (getValue('stat_enabled')) {
			if (config.services.statistics.enabled !== '1') {
				cmd.push('uci set system.@system[0].stat=1');
				cmd.push('/sbin/stat-cron.sh');
			}
		} else {
			if (config.services.statistics.enabled == '1') {
				cmd.push('uci set system.@system[0].stat=0');
				cmd.push('/sbin/stat-cron.sh');
			}
		}
	}

	if (config.button.code != '') {
		var action = getValue('system_button');
		if (config.button.action != action) {
			cmd.push('rm /etc/rc.button/' + config.button.code + ' >/dev/null');
			cmd.push('[ -e /usr/share/easyconfig/rc.button/' + action + ' ] && ln -s /usr/share/easyconfig/rc.button/' + action + ' /etc/rc.button/' + config.button.code);
		}
	}

	if (config.button_reset > -1) {
		if (getValue('system_button_reset')) {
			cmd.push('[ -e /etc/rc.button/reset ] || cp /usr/share/easyconfig/rc.button/reset /etc/rc.button/reset');
		} else {
			cmd.push('[ -e /etc/rc.button/reset ] && rm /etc/rc.button/reset');
		}
	}

	cmd.push('uci set easyconfig.global=easyconfig');
	cmd.push('uci set easyconfig.global.datarec_period=' + getValue('datarec_period'));

	// description
	var notes = getValue('system_notes');
	if (notes != '') {
		if (validateLengthRange(notes, 0, 4096) != 0) {
			showMsg('Błąd w polu ' + getLabelText('system_notes'), true);
			return;
		}
	}
	cmd.push('uci set system.@system[0].notes="' + escapeShell(notes.replace(/\r?\n/g, '\\n')) + '"');
	cmd.push('uci set easyconfig.global.showprelogin=' + (getValue('system_notes_showprelogin') ? '1' : '0'));

	var flow = '0';
	if (getValue('firewall_flowoffloading')) { flow = '1'; }
	cmd.push('T=$(uci show firewall | awk -F[.=] \'/=defaults$/{print $2}\')');
	cmd.push('uci set firewall.$T.flow_offloading=' + flow);
	cmd.push('uci set firewall.$T.flow_offloading_hw=' + flow);

	// commit & restart services
	cmd.push('uci commit');
	cmd.push('reload_config');
	cmd.push('/etc/init.d/firewall restart');
	cmd.push('ifup wan');
	if (wlan_restart_required) {
		cmd.push('wifi down');
		cmd.push('sleep 2');
		cmd.push('wifi');
	}

	execute(cmd, showconfig);
}

function showstatistics() {
	var w = window.open('https://dl.eko.one.pl/cgi-bin/router.cgi?token=' + config.services.statistics.token, '_blank');
	w.focus();
}

/*****************************************************************************/

function showwanup(data) {
	var html = 'Wznowienia połączenia z internetem';
	var sorted = JSON.parse(atob(data)).sort((a, b) => a - b);
	if (sorted.length > 9)
		html += '<br>(ostatnie 10)';
	html += '<hr>';
	for (var idx = 0; idx < sorted.length; idx++) {
		html += createRowForModal(getDateTimeSince(sorted[idx]), formatDuration(sorted[idx], true) + ' temu');
	}
	showMsg(html);
}

var NETSTAT_MS = 1000;
var NETSTAT_HIST = 180;

var netstat = { timer: null, busy: 0, counters: {}, wanhist: [], onwan: null };

function netstatVisible() {
	var e = document.getElementById('div_status');
	return !!(e && e.offsetParent !== null);
}

function netstatStore(key, dev, devs, now) {
	var d = dev ? devs[dev] : null;
	if (!d || !d.statistics) { return false; }
	var rx = d.statistics.rx_bytes, tx = d.statistics.tx_bytes;
	var old = netstat.counters[key];
	if (key == 'wan' && old && now > old.t) {
		var dt = (now - old.t) / 1000;
		var drx = rx - old.rx, dtx = tx - old.tx;
		if (drx < 0) { drx = 0; }
		if (dtx < 0) { dtx = 0; }
		netstat.wanhist.push({ t: now, rx: drx / dt, tx: dtx / dt });
		if (netstat.wanhist.length > NETSTAT_HIST) { netstat.wanhist.shift(); }
	}
	netstat.counters[key] = { t: now, rx: rx, tx: tx };
	return true;
}

function netstatPoll() {
	var sent = (new Date()).getTime();
	if (netstat.busy && sent - netstat.busy < 5000) { return; }
	netstat.busy = sent;
	ubus_call_nomsg('network.device', 'status', {}, function(devs) {
		netstat.busy = 0;
		if (!devs || !netstat.timer) { return; }
		var now = (new Date()).getTime();
		var wan = netstatStore('wan', config.wan_ifname, devs, now);
		for (var i = 0; i < topo.ifaces.length; i++) {
			netstatStore(topo.ifaces[i], topo.ifaces[i], devs, now);
		}
		for (var q = 0; q < topo.nets.length; q++) {
			if (topo.nets[q].device) { netstatStore('n:' + topo.nets[q].section, topo.nets[q].device, devs, now); }
		}
		if (wan && netstat.onwan) { netstat.onwan(); }
	});
}

function netstatTick() {
	if (!netstatVisible()) {
		netstatStop();
		return;
	}
	netstatPoll();
}

function netstatStart() {
	if (netstat.timer) { return; }
	netstat.timer = setInterval(netstatTick, NETSTAT_MS);
	netstatPoll();
}

function netstatStop() {
	clearInterval(netstat.timer); netstat.timer = null;
	netstat.busy = 0;
	netstat.counters = {};
	netstat.wanhist = [];
	netstat.onwan = null;
}

function convertToSpeed(val, fixedpow) {
	var sizes;
	if (bandwidth.showInBytes) {
		sizes = ['B/s', 'kB/s', 'MB/s', 'GB/s'];
	} else {
		sizes = ['bit/s', 'kbit/s', 'Mbit/s', 'Gbit/s'];
		val *= 8;
	}
	if (val == 0) { return '0'; }
	var i;
	if (fixedpow) {
		i = fixedpow;
	} else {
		i = parseInt(Math.floor(Math.log(val) / Math.log(1000)));
	}
	if (i < 0) { return '0'; }
	if (i > 3) { i = 3; }
	var v = val / Math.pow(1000, i);
	return ((i > 0 && v < 10) ? v.toFixed(1) : String(Math.round(v))) + ' ' + sizes[i];
}

var bandwidth = { bandwidthTimer: null, showInBytes: false, showAvg: false };

function bandwidthcallback(val) {
	bandwidth.showInBytes = val;
	toggleClass('bandwidth_bits', 'select-option-active', !val);
	toggleClass('bandwidth_bytes', 'select-option-active', val);
}

function bandwidthcallbackavg() {
	var e = document.getElementById('bandwidth_avg');
	bandwidth.showAvg = !e.classList.contains('select-option-active');
	toggleClass(e, 'select-option-active', bandwidth.showAvg);
}

function showbandwidth(mac, section) {
	var html = '';
	html += '<div class="row"><div class="col-xs-5 col-sm-6 text-right">Wysłano</div><div class="col-xs-7 col-sm-6 text-left"><p id="bandwidth_all_tx">-</p></div></div>';
	html += '<div class="row"><div class="col-xs-5 col-sm-6 text-right">Pobrano</div><div class="col-xs-7 col-sm-6 text-left"><p id="bandwidth_all_rx">-</p></div></div>';
	html += '<div class="row"><div class="col-xs-3 col-xs-offset-5 col-sm-3 col-sm-offset-6 text-left"><p>teraz</p></div><div class="col-xs-4 col-sm-3 text-left"><p>maks.</p></div></div>';
	html += '<div class="row"><div class="col-xs-5 col-sm-6 text-right" id="bandwidth_speed_label_tx">Szybkość wysyłania</div><div class="col-xs-3 col-sm-3 text-left"><p id="bandwidth_speed_tx">-</p></div><div class="col-xs-4 col-sm-3 text-left"><p id="bandwidth_speed_max_tx">-</p></div></div>';
	html += '<div class="row"><div class="col-xs-5 col-sm-6 text-right" id="bandwidth_speed_label_rx">Szybkość pobierania</div><div class="col-xs-3 col-sm-3 text-left"><p id="bandwidth_speed_rx">-</p></div><div class="col-xs-4 col-sm-3 text-left"><p id="bandwidth_speed_max_rx">-</p></div></div>';
	html += '<div class="row space"><div class="col-xs-5 col-sm-6 text-right">Opcje</div><div class="col-xs-7 col-sm-6 text-left">';
	html += '<span id="bandwidth_bits" class="select-option" onclick="bandwidthcallback(false);">bity</span>';
	html += '<span id="bandwidth_bytes" class="select-option" onclick="bandwidthcallback(true);">bajty</span>';
	html += '<span id="bandwidth_avg" class="select-option" onclick="bandwidthcallbackavg();">średnia</span>';
	html += '</div></div>';
	html += '<div class="row" id="div_bandwidth"><div class="col-xs-12"><canvas id="bandwidth" height="400"></canvas></div></div>';
	showMsg(html);
	clearInterval(bandwidth.bandwidthTimer); bandwidth.bandwidthTimer = null;
	netstat.onwan = null;
	var bandwidth_arr = []; bandwidth_arr[0] = []; bandwidth_arr[1] = [];
	var bandwidth_max = []; bandwidth_max['tx'] = 0; bandwidth_max['rx'] = 0;
	var txcolor = getCssVariable('--ec-success', 'green');
	var rxcolor = getCssVariable('--ec-info', 'blue');
	var bandwidth_legend = [{color: txcolor, elements: ['bandwidth_speed_label_tx', 'bandwidth_speed_tx', 'bandwidth_speed_max_tx']}, {color: rxcolor, elements: ['bandwidth_speed_label_rx', 'bandwidth_speed_rx', 'bandwidth_speed_max_rx']}];
	livegraph.draw( { element: 'bandwidth', data: bandwidth_arr, legend: bandwidth_legend } );

	function bandwidthWanDraw() {
		var h = netstat.wanhist;
		var c = netstat.counters.wan;
		if (c) {
			setValue('bandwidth_all_tx', bytesToSize(c.tx));
			setValue('bandwidth_all_rx', bytesToSize(c.rx));
		}
		if (h.length == 0) { return; }
		var last = h[h.length - 1];
		var from = last.t - 180000;
		bandwidth_arr = [[], []];
		for (var i = 0; i < h.length; i++) {
			if (h[i].t < from) { continue; }
			bandwidth_arr[0].push([h[i].t, h[i].tx]);
			bandwidth_arr[1].push([h[i].t, h[i].rx]);
			if (h[i].tx > bandwidth_max['tx']) { bandwidth_max['tx'] = h[i].tx; }
			if (h[i].rx > bandwidth_max['rx']) { bandwidth_max['rx'] = h[i].rx; }
		}
		setValue('bandwidth_speed_tx', convertToSpeed(last.tx));
		setValue('bandwidth_speed_rx', convertToSpeed(last.rx));
		setValue('bandwidth_speed_max_tx', convertToSpeed(bandwidth_max['tx']));
		setValue('bandwidth_speed_max_rx', convertToSpeed(bandwidth_max['rx']));
		livegraph.draw( { element: 'bandwidth', data: bandwidth_arr, legend: bandwidth_legend } );
	}

	if (config.wan_ifname != '' || mac) {
		bandwidthcallback(false);
		bandwidth.showAvg = false;
		if (mac) {
			var bandwidth_busy = 0;
			var bandwidth_old = []; bandwidth_old['tx'] = -1; bandwidth_old['t'] = 0;
			bandwidth.bandwidthTimer = setInterval(function() {
				var e = document.getElementById('bandwidth_all_tx');
				if (!e || e.offsetParent === null) {
					clearInterval(bandwidth.bandwidthTimer); bandwidth.bandwidthTimer = null;
					for (var idx = 0; idx < clients.length; idx++) {
						if (clients[idx].mac == mac && clients[idx].active) {
							if (bandwidth_old['tx'] > -1) {
								clients[idx].tx = bandwidth_old['tx'];
								clients[idx].rx = bandwidth_old['rx'];
							}
							clientscallback('');
							break;
						}
					}
					return;
				}
				var sent = (new Date()).getTime();
				if (bandwidth_busy && sent - bandwidth_busy < 5000) { return; }
				bandwidth_busy = sent;
				ubus_call_nomsg('easyconfig', 'clientbandwidth', { 'mac': mac, 'section': section }, function(data) {
					bandwidth_busy = 0;
					var now = (new Date()).getTime();
					var tx = 0;
					var rx = 0;
					for (var idx = 0; idx < data.result.length; idx++) {
						tx += data.result[idx].tx_bytes;
						rx += data.result[idx].rx_bytes;
					}
					setValue('bandwidth_all_tx', bytesToSize(tx));
					setValue('bandwidth_all_rx', bytesToSize(rx));
					if (bandwidth_old['tx'] != -1 && now > bandwidth_old['t']) {
						var dt = (now - bandwidth_old['t']) / 1000;
						var dtx = (tx - bandwidth_old['tx']) / dt;
						var drx = (rx - bandwidth_old['rx']) / dt;
						if (dtx < 0) { dtx = 0; }
						if (drx < 0) { drx = 0; }
						setValue('bandwidth_speed_tx', convertToSpeed(dtx));
						setValue('bandwidth_speed_rx', convertToSpeed(drx));
						if (dtx > bandwidth_max['tx']) { bandwidth_max['tx'] = dtx; }
						if (drx > bandwidth_max['rx']) { bandwidth_max['rx'] = drx; }
						setValue('bandwidth_speed_max_tx', convertToSpeed(bandwidth_max['tx']));
						setValue('bandwidth_speed_max_rx', convertToSpeed(bandwidth_max['rx']));
						bandwidth_arr[0].push([now, dtx]);
						bandwidth_arr[1].push([now, drx]);
						if ((bandwidth_arr[0]).length > 181) {
							bandwidth_arr[0].shift();
							bandwidth_arr[1].shift();
						}
						livegraph.draw({element: 'bandwidth', data: bandwidth_arr, legend: bandwidth_legend});
					}
					bandwidth_old['tx'] = tx;
					bandwidth_old['rx'] = rx;
					bandwidth_old['t'] = now;
				});
			}, 1000);
		} else {
			netstat.onwan = function() {
				var e = document.getElementById('bandwidth_all_tx');
				if (!e || e.offsetParent === null) {
					netstat.onwan = null;
					var c = netstat.counters.wan;
					if (c) {
						setValue('wan_tx', '<span class="click" onclick="showbandwidth(\'\',\'\');">' + bytesToSize(c.tx) + '</span>');
						setValue('wan_rx', '<span class="click" onclick="showbandwidth(\'\',\'\');">' + bytesToSize(c.rx) + '</span>');
					}
					return;
				}
				bandwidthWanDraw();
			};
			bandwidthWanDraw();
		}
	}
}

var physicalports = [];
var portsmapping = [];
var simslot = {};

function portLabel(port) {
	var found = portsmapping.find(p => p.port === port);
	return found ? found.name : port.toUpperCase();
}

/* topo: network path  */

var TOPO_NS = 'http://www.w3.org/2000/svg';
var TOPO_ICONS = {
	globe: ['M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18Z', 'M3.4 9.2h17.2M3.4 14.8h17.2', 'M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9c-2.4-2.5-3.6-5.5-3.6-9s1.2-6.5 3.6-9Z'],
	router: ['M4.5 13h15a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-15a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Z', 'M7 16h.01M10 16h.01', 'M8 13 6 6.5M16 13l2-6.5'],
	down: ['M12 5v14', 'M6.5 13.5 12 19l5.5-5.5'],
	up: ['M12 19V5', 'M6.5 10.5 12 5l5.5 5.5'],
	lock: ['M6.5 11h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'],
	unlock: ['M6.5 11h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z', 'M8.5 11V8a3.5 3.5 0 0 1 6.8-1.2']
};
var TOPO_BUSY = 50e3;
var TOPO_RATE_MS = 2000;
var TOPO_DATA_MS = 10000;

var topo = { key: null, n: null, model: null, data: null, nets: [], ifaces: [], counters: {}, rates: {}, wires: {}, rateTimer: null, dataTimer: null, pending: false, ro: null, refreshBusy: 0 };

function topoEl(tag, cls, kids) {
	var e = document.createElement(tag);
	if (cls) { e.className = cls; }
	if (kids) {
		for (var i = 0; i < kids.length; i++) {
			if (kids[i]) { e.appendChild(kids[i]); }
		}
	}
	return e;
}

function topoSvg(tag, attrs) {
	var e = document.createElementNS(TOPO_NS, tag);
	for (var k in attrs) {
		e.setAttribute(k, attrs[k]);
	}
	return e;
}

function topoIcon(name, cls) {
	var s = topoSvg('svg', { 'class': 'topo-icon' + (cls ? ' ' + cls : ''), 'viewBox': '0 0 24 24', 'aria-hidden': 'true', 'focusable': 'false' });
	var list = TOPO_ICONS[name];
	for (var i = 0; i < list.length; i++) {
		s.appendChild(topoSvg('path', { 'd': list[i] }));
	}
	return s;
}

function topoText(e, t) {
	if (e.textContent !== t) { e.textContent = t; }
}

function topoClass(e, c) {
	if (e.className !== c) { e.className = c; }
}

function topoBits(bps) {
	var u = ['bit/s', 'kbit/s', 'Mbit/s', 'Gbit/s'];
	var i = 0;
	while (bps >= 1000 && i < 3) { bps /= 1000; i++; }
	return { v: (i > 0 && bps < 10) ? bps.toFixed(1) : String(Math.round(bps)), u: u[i] };
}

function topoBandLabel(freq) {
	var b = freq2band(freq);
	if (b == 2) { return '2.4 GHz'; }
	if (b == 5) { return '5 GHz'; }
	if (b == 6) { return '6 GHz'; }
	return 'Wi-Fi';
}

function topoBandClass(freq) {
	var b = freq2band(freq);
	return b == 2 ? '2g' : b == 5 ? '5g' : b == 6 ? '6g' : 'x';
}

function topoGen(hwmode) {
	hwmode = hwmode || '';
	if (hwmode.indexOf('be') >= 0) { return 'Wi-Fi 7'; }
	if (hwmode.indexOf('ax') >= 0) { return 'Wi-Fi 6'; }
	if (hwmode.indexOf('ac') >= 0) { return 'Wi-Fi 5'; }
	if (hwmode.indexOf('n') >= 0) { return 'Wi-Fi 4'; }
	return '';
}

function topoClients(n) {
	var m10 = n % 10, m100 = n % 100;
	if (n == 1) { return '1 klient'; }
	if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) { return n + ' klienty'; }
	return n + ' klientów';
}

function topoSpeed(bps) {
	return bps > 100e6 ? 3 : bps > 5e6 ? 2 : 1;
}

function topoExtraSsids(radio) {
	var out = [];
	for (var i = 0; i < topo.nets.length; i++) {
		var w = topo.nets[i].wireless || [];
		var on = 0;
		for (var j = 0; j < w.length; j++) {
			for (var r in w[j]) {
				if (w[j][r].disabled != 1 && w[j][r].radio_disabled != 1) { on++; }
			}
		}
		for (var j = 0; j < w.length; j++) {
			var o = w[j][radio];
			if (o && o.disabled != 1 && o.radio_disabled != 1) {
				out.push({ ssid: o.ssid, enc: o.encryption, hidden: o.hidden == 1, net: topo.nets[i].description || topo.nets[i].section, sec: topo.nets[i].section, interface: o.interface, clients: on ? (o.clients || 0) : null });
			}
		}
	}
	return out;
}

function topoModel(data) {
	var cur = data.wlan_current_channels || [];
	var byPhy = {};
	var i;
	for (i = 0; i < cur.length; i++) {
		if (!byPhy[cur[i].phy]) { byPhy[cur[i].phy] = []; }
		byPhy[cur[i].phy].push(cur[i]);
	}
	var radios = [];
	var seen = {};
	var devs = config.wlan_devices || [];
	for (i = 0; i < devs.length; i++) {
		var c = config[devs[i]];
		var list = byPhy[c.wlan_phy] || [];
		var freq = list.length ? list[0].freq : 0;
		if (!freq) {
			for (var ch in c.wlan_channels) {
				freq = c.wlan_channels[ch][0];
				break;
			}
		}
		radios.push({ id: devs[i], freq: freq, gen: topoGen(c.wlan_hwmode), disabled: c.wlan_disabled == 1, list: list, cfg: c, extra: c.wlan_disabled == 1 ? [] : topoExtraSsids(devs[i]) });
		seen[c.wlan_phy] = true;
	}
	for (var phy in byPhy) {
		if (!seen[phy]) {
			radios.push({ id: phy, freq: byPhy[phy][0].freq, gen: '', disabled: false, list: byPhy[phy], cfg: null, extra: [] });
		}
	}
	radios.sort(function(a, b) { return (a.freq || 99999) - (b.freq || 99999); });
	return radios;
}

function topoBuild(radios, key) {
	var path = document.getElementById('topo-path');
	if (!path) { return; }
	while (path.firstChild) { path.removeChild(path.firstChild); }
	path.className = 'topo-path' + (radios.length ? '' : ' topo-nowifi');
	var n = { radios: [] };
	topo.wires = {};

	n.wires = topoSvg('svg', { 'class': 'topo-wires', 'viewBox': '0 0 10 10', 'aria-hidden': 'true' });
	path.appendChild(n.wires);

	n.gwKicker = topoEl('span', 'topo-kicker');
	n.gwTitle = topoEl('span', 'topo-title');
	n.gwSub = topoEl('span', 'topo-sub');
	n.gw = topoEl('div', 'topo-node topo-node-gw', [
		topoEl('span', 'topo-ico', [topoIcon('globe')]),
		topoEl('span', 'topo-body', [n.gwKicker, n.gwTitle, n.gwSub])
	]);

	n.upVal = topoEl('b'); n.upUnit = topoEl('small');
	n.dnVal = topoEl('b'); n.dnUnit = topoEl('small');
	n.linkMeta = topoEl('span', 'topo-link-meta');
	n.link = topoEl('div', 'topo-link-label', [
		topoEl('span', 'topo-rate topo-rate-up', [topoIcon('up'), n.upVal, n.upUnit]),
		topoEl('span', 'topo-link-below', [
			topoEl('span', 'topo-rate topo-rate-down', [topoIcon('down'), n.dnVal, n.dnUnit]),
			n.linkMeta
		])
	]);

	n.apKicker = topoEl('span', 'topo-kicker');
	n.apTitle = topoEl('span', 'topo-title');
	n.apAddr = topoEl('span', 'topo-sub topo-mono');
	n.apUp = topoEl('span', 'topo-sub');
	n.ap = topoEl('div', 'topo-node topo-node-ap', [
		topoEl('span', 'topo-ico', [topoIcon('router')]),
		topoEl('span', 'topo-body', [n.apKicker, n.apTitle, n.apAddr, n.apUp])
	]);

	n.branches = topoEl('div', 'topo-branches');

	for (var i = 0; i < radios.length; i++) {
		var r = radios[i];
		var b = { id: r.id, ssids: [] };
		b.badge = topoEl('span', 'topo-band');
		b.gen = topoEl('span', 'topo-gen');
		b.title = topoEl('span', 'topo-title');
		b.sub = topoEl('span', 'topo-sub');
		b.el = topoEl('div', 'topo-node topo-node-radio', [
			topoEl('span', 'topo-body', [topoEl('span', 'topo-kicker', [b.badge, b.gen]), b.title, b.sub])
		]);
		var col = topoEl('div', 'topo-branch-ssids');
		for (var j = 0; j < r.list.length; j++) {
			var sn = { iface: r.list[j].interface, tone: null, ico: null };
			sn.name = topoEl('span');
			sn.title = topoEl('span', 'topo-title topo-ssid-name', [sn.name]);
			sn.kicker = topoEl('span', 'topo-kicker');
			sn.count = topoEl('span', 'topo-sub');
			sn.el = topoEl('a', 'topo-node topo-node-ssid', [topoEl('span', 'topo-body', [sn.kicker, sn.title, sn.count])]);
			sn.el.href = '#';
			sn.el.draggable = false;
			sn.el.onclick = function() { btn_pages('clients'); return false; };
			b.ssids.push(sn);
			col.appendChild(sn.el);
		}
		for (var k = 0; k < r.extra.length; k++) {
			var xn = { iface: r.extra[k].interface, extra: true, tone: null, ico: null };
			xn.name = topoEl('span');
			xn.title = topoEl('span', 'topo-title topo-ssid-name', [xn.name]);
			xn.kicker = topoEl('span', 'topo-kicker');
			xn.count = topoEl('span', 'topo-sub');
			xn.el = topoEl('a', 'topo-node topo-node-ssid', [topoEl('span', 'topo-body', [xn.kicker, xn.title, xn.count])]);
			xn.el.href = '#';
			xn.el.draggable = false;
			xn.el.onclick = function() { btn_pages('networks'); return false; };
			b.ssids.push(xn);
			col.appendChild(xn.el);
		}
		b.wrap = topoEl('div', 'topo-branch', [b.el, col]);
		n.radios.push(b);
		n.branches.appendChild(b.wrap);
	}

	n.lanKicker = topoEl('span', 'topo-kicker');
	n.lanTitle = topoEl('span', 'topo-title topo-mono');
	n.lanSub = topoEl('span', 'topo-sub');
	n.lan = topoEl('a', 'topo-node topo-node-radio topo-node-net', [
		topoEl('span', 'topo-body', [n.lanKicker, n.lanTitle, n.lanSub])
	]);
	n.lan.href = '#';
	n.lan.draggable = false;
	n.lan.onclick = function() { btn_pages('clients'); return false; };
	var netCol = topoEl('div', 'topo-branch-nets', [n.lan]);
	n.nets = [];
	for (var q = 0; q < topo.nets.length; q++) {
		var nn = { id: topo.nets[q].section };
		nn.kicker = topoEl('span', 'topo-kicker');
		nn.title = topoEl('span', 'topo-title topo-mono');
		nn.sub = topoEl('span', 'topo-sub');
		nn.el = topoEl('a', 'topo-node topo-node-radio topo-node-net', [topoEl('span', 'topo-body', [nn.kicker, nn.title, nn.sub])]);
		nn.el.href = '#';
		nn.el.draggable = false;
		nn.el.onclick = function() { btn_pages('networks'); return false; };
		n.nets.push(nn);
		netCol.appendChild(nn.el);
	}
	n.branches.appendChild(topoEl('div', 'topo-branch', [netCol]));

	path.appendChild(n.gw);
	path.appendChild(n.link);
	path.appendChild(n.ap);
	path.appendChild(n.branches);

	topo.n = n;
	topo.key = key;
	if (window.ResizeObserver) {
		if (!topo.ro) { topo.ro = new ResizeObserver(function() { topoSchedule(); }); }
		topo.ro.disconnect();
		topo.ro.observe(path);
	}
}

function topoUpdate(data) {
	topo.data = data;
	var radios = topoModel(data);
	topo.model = radios;
	var key = [];
	var ifaces = [];
	for (var i = 0; i < radios.length; i++) {
		var names = [];
		for (var j = 0; j < radios[i].list.length; j++) {
			names.push(radios[i].list[j].interface);
			ifaces.push(radios[i].list[j].interface);
		}
		var xs = [];
		for (var k = 0; k < radios[i].extra.length; k++) {
			var x = radios[i].extra[k];
			xs.push(x.ssid + ':' + (x.interface || ''));
			if (x.interface) { ifaces.push(x.interface); }
		}
		key.push(radios[i].id + ':' + names.join(',') + '+' + xs.join(','));
	}
	key = key.join('|');
	for (var q = 0; q < topo.nets.length; q++) { key += '#n' + topo.nets[q].section; }
	var path = document.getElementById('topo-path');
	if (!path) { return; }
	if (!topo.n || topo.key !== key || !path.contains(topo.n.gw)) { topoBuild(radios, key); }
	topo.ifaces = ifaces;
	topoPaint();
}

function topoRadioRate(b) {
	var rx = 0, tx = 0, any = false;
	for (var i = 0; i < b.ssids.length; i++) {
		var r = topo.rates[b.ssids[i].iface];
		if (r) { any = true; rx += r.rx; tx += r.tx; }
	}
	return any ? { rx: rx, tx: tx } : null;
}

function topoOffline(data) {
	return (data.wan_uptime == '' || !data.wan_tx || data.wan_tx == '0' || !data.wan_rx || data.wan_rx == '0');
}

function topoPaint() {
	var n = topo.n, data = topo.data, radios = topo.model;
	if (!n || !data || !radios) { return; }
	var offline = topoOffline(data);
	var wan = topo.rates.wan || null;

	topoText(n.gwKicker, 'Internet');
	topoText(n.gwTitle, data.wan_gateway ? data.wan_gateway : '-');
	topoText(n.gwSub, (data.wan_dns && data.wan_dns.length) ? 'DNS ' + data.wan_dns[0] : (offline ? 'Brak połączenia' : '-'));
	topoClass(n.gw, 'topo-node topo-node-gw' + (offline ? ' topo-node-off' : ''));

	var dn = wan ? topoBits(wan.rx) : { v: '-', u: '' };
	var up = wan ? topoBits(wan.tx) : { v: '-', u: '' };
	topoText(n.dnVal, dn.v); topoText(n.dnUnit, dn.u);
	topoText(n.upVal, up.v); topoText(n.upUnit, up.u);
	topoText(n.linkMeta, (config.wan_proto && config.wan_proto != 'none' ? (wandesc[config.wan_proto] ?? config.wan_proto) : ''));
	n.gwActive = !!(wan && !offline && wan.rx + wan.tx > TOPO_BUSY);
	n.gwRate = wan ? wan.rx + wan.tx : 0;
	n.offline = offline;

	topoText(n.apKicker, 'To urządzenie');
	topoText(n.apTitle, config.system_hostname || 'Router');
	topoText(n.apAddr, data.wan_ipaddr ? data.wan_ipaddr : '-');
	topoText(n.apUp, data.system_uptime != '' ? 'działa ' + formatDuration(data.system_uptime, false) : '');

	for (var i = 0; i < n.radios.length && i < radios.length; i++) {
		var b = n.radios[i], r = radios[i];
		var first = r.list.length ? r.list[0] : null;
		var rr = topoRadioRate(b);
		var off = r.disabled || (!r.list.length && !r.extra.length);
		topoClass(b.el, 'topo-node topo-node-radio' + (off ? ' topo-node-off' : ''));
		topoClass(b.badge, 'topo-band topo-band-' + topoBandClass(r.freq));
		topoText(b.badge, topoBandLabel(r.freq));
		topoText(b.gen, r.gen);
		topoText(b.title, first && first.channel ? 'Kanał ' + first.channel + ' · ' + (first.width || 20) + ' MHz' : 'Kanał -');
		topoText(b.sub, r.disabled ? 'Wyłączone' : (!r.list.length && !r.extra.length) ? 'Nieaktywne' : rr ? '↓ ' + topoBits(rr.tx).v + ' ' + topoBits(rr.tx).u : '-');
		b.active = !!(rr && rr.rx + rr.tx > TOPO_BUSY);
		b.rate = rr ? rr.rx + rr.tx : 0;
		for (var j = 0; j < b.ssids.length; j++) {
			var sn = b.ssids[j], l = r.list[j];
			if (!l) { continue; }
			var clients = l.clients || 0;
			var tone = null;
			var hidden = '';
			if (r.cfg && r.cfg.wlan_ssid === l.ssid) {
				tone = r.cfg.wlan_encryption == 'none' ? 'unlock' : 'lock';
				hidden = r.cfg.wlan_hidden == 0 ? '' : ' (ukryta)';
			}
			if (sn.tone !== tone) {
				if (sn.ico) { sn.title.removeChild(sn.ico); sn.ico = null; }
				if (tone) { sn.ico = topoIcon(tone, 'topo-icon-sm'); sn.title.insertBefore(sn.ico, sn.name); }
				sn.tone = tone;
			}
			topoClass(sn.el, 'topo-node topo-node-ssid' + (clients ? '' : ' topo-node-idle'));
			topoText(sn.name, l.ssid ? (l.ssid + hidden) : '-' );
			topoText(sn.count, topoClients(clients));
			topoText(sn.kicker, 'Sieć lokalna');
			var sr = topo.rates[sn.iface];
			sn.active = !!(sr && sr.rx + sr.tx > TOPO_BUSY);
		}
		for (var k = 0; k < r.extra.length; k++) {
			var xn = b.ssids[r.list.length + k], x = r.extra[k];
			if (!xn) { continue; }
			var xtone = x.enc == 'none' ? 'unlock' : 'lock';
			if (xn.tone !== xtone) {
				if (xn.ico) { xn.title.removeChild(xn.ico); }
				xn.ico = topoIcon(xtone, 'topo-icon-sm');
				xn.title.insertBefore(xn.ico, xn.name);
				xn.tone = xtone;
			}
			topoText(xn.name, x.ssid ? (x.ssid + (x.hidden ? ' (ukryta)' : '')) : '-');
			var er = xn.iface ? topo.rates[xn.iface] : null;
			xn.rate = er ? er.rx + er.tx : 0;
			xn.active = xn.rate > TOPO_BUSY;
			topoText(xn.count, x.net);
			topoText(xn.kicker, x.net);
			topoText(xn.count, x.clients === null ? '' : topoClients(x.clients));
			topoClass(xn.el, 'topo-node topo-node-ssid' + (x.clients ? '' : ' topo-node-idle'));
		}
	}

	topoText(n.lanKicker, 'Sieć lokalna');
	topoText(n.lanTitle, config.lan_ipaddr || '-');
	topoText(n.lanSub, topoClients(data.lan_clients || 0));
	topoClass(n.lan, 'topo-node topo-node-radio topo-node-net' + (data.lan_clients ? '' : ' topo-node-idle'));
	for (var q = 0; q < n.nets.length && q < topo.nets.length; q++) {
		var nd = topo.nets[q], nc = nd.lan_clients || 0;
		topoText(n.nets[q].kicker, nd.description || nd.section);
		topoText(n.nets[q].title, nd.ipaddr || '-');
		topoText(n.nets[q].sub, topoClients(nc));
		topoClass(n.nets[q].el, 'topo-node topo-node-radio topo-node-net' + (nc ? '' : ' topo-node-idle'));
		var nr = topo.rates['n:' + nd.section];
		n.nets[q].lan_clients = nc;
		n.nets[q].rate = nr ? nr.rx + nr.tx : 0;
		n.nets[q].active = n.nets[q].rate > TOPO_BUSY;
	}

	topoSchedule();
}

function topoWireList() {
	var n = topo.n, out = [];
	if (!n || !n.gw) { return out; }
	out.push({ key: 'gw', from: n.gw, to: n.ap, active: n.gwActive, speed: topoSpeed(n.gwRate), main: true, down: n.offline });
	for (var i = 0; i < n.radios.length; i++) {
		var b = n.radios[i];
		out.push({ key: 'r:' + b.id, from: n.ap, to: b.el, active: b.active, speed: topoSpeed(b.rate) });
		for (var j = 0; j < b.ssids.length; j++) {
			out.push({ key: 's:' + b.id + ':' + j, from: b.el, to: b.ssids[j].el, active: b.ssids[j].active, speed: topoSpeed(b.ssids[j].rate || 0) });
		}
	}
	for (var q = 0; q < n.nets.length; q++) {
		out.push({ key: 'n:' + n.nets[q].id, from: n.ap, to: n.nets[q].el, active: false, still: !!n.nets[q].lan_clients, speed: 1 });
	}
	out.push({ key: 'lan', from: n.ap, to: n.lan, active: false, still: !!(topo.data && topo.data.lan_clients), speed: 1 });
	return out;
}

function topoCurve(a, b) {
	function f(v) { return v.toFixed(1); }
	if (b.l >= a.r - 2) {
		var mx = (a.r + b.l) / 2;
		return 'M' + f(a.r) + ' ' + f(a.cy) + 'C' + f(mx) + ' ' + f(a.cy) + ' ' + f(mx) + ' ' + f(b.cy) + ' ' + f(b.l) + ' ' + f(b.cy);
	}
	var x1 = a.l + 18, y1 = a.b, x2 = b.l, y2 = b.cy;
	if (x2 <= x1 + 6) { return 'M' + f(x1) + ' ' + f(y1) + 'V' + f(b.t); }
	var rad = Math.min(8, Math.max(0, y2 - y1));
	return 'M' + f(x1) + ' ' + f(y1) + 'V' + f(y2 - rad) + 'Q' + f(x1) + ' ' + f(y2) + ' ' + f(x1 + rad) + ' ' + f(y2) + 'H' + f(x2);
}

function topoSchedule() {
	if (topo.pending) { return; }
	topo.pending = true;
	window.requestAnimationFrame(function() { topo.pending = false; topoDraw(); });
}

function topoDraw() {
	var path = document.getElementById('topo-path'), n = topo.n;
	if (!path || !n || !n.gw || !path.contains(n.gw)) { return; }
	var box = path.getBoundingClientRect();
	if (!box.width) { return; }
	var svg = n.wires;
	var w = Math.round(box.width), h = Math.round(box.height);
	if (svg.getAttribute('viewBox') !== '0 0 ' + w + ' ' + h) {
		svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
		svg.setAttribute('width', w);
		svg.setAttribute('height', h);
	}
	function rect(el) {
		var b = el.getBoundingClientRect();
		return { l: b.left - box.left, r: b.right - box.left, t: b.top - box.top, b: b.bottom - box.top, cy: (b.top + b.bottom) / 2 - box.top };
	}
	var list = topoWireList(), seen = {};
	for (var i = 0; i < list.length; i++) {
		var wd = list[i];
		seen[wd.key] = true;
		var g = topo.wires[wd.key];
		if (!g) {
			g = topo.wires[wd.key] = { base: topoSvg('path'), flow: topoSvg('path'), d: null };
			svg.appendChild(g.base);
			svg.appendChild(g.flow);
		}
		var d = topoCurve(rect(wd.from), rect(wd.to));
		if (g.d !== d) {
			g.base.setAttribute('d', d);
			g.flow.setAttribute('d', d);
			g.d = d;
		}
		var on = !wd.down && (wd.active || wd.still);
		g.base.setAttribute('class', 'topo-wire' + (wd.main ? ' topo-wire-main' : '') + (wd.down ? ' topo-wire-down' : '') + (on ? ' topo-wire-on' : ''));
		g.flow.setAttribute('class', 'topo-flow topo-flow-' + wd.speed + (wd.active && !wd.down ? ' topo-flow-on' : ''));
	}
	for (var k in topo.wires) {
		if (!seen[k]) {
			svg.removeChild(topo.wires[k].base);
			svg.removeChild(topo.wires[k].flow);
			delete topo.wires[k];
		}
	}
}

function topoVisible() {
	var p = document.getElementById('topo-path');
	return !!(p && p.offsetParent !== null);
}

function topoCount(key) {
	var cur = netstat.counters[key];
	if (!cur) { return; }
	var old = topo.counters[key];
	if (old && cur.t > old.t) {
		var dt = (cur.t - old.t) / 1000;
		var drx = cur.rx - old.rx, dtx = cur.tx - old.tx;
		if (drx < 0) { drx = 0; }
		if (dtx < 0) { dtx = 0; }
		topo.rates[key] = { rx: drx * 8 / dt, tx: dtx * 8 / dt };
	}
	topo.counters[key] = cur;
}

function topoTick() {
	if (!topoVisible()) { topoStop(); return; }
	topoCount('wan');
	for (var i = 0; i < topo.ifaces.length; i++) {
		topoCount(topo.ifaces[i]);
	}
	for (var q = 0; q < topo.nets.length; q++) {
		topoCount('n:' + topo.nets[q].section);
	}
	topoPaint();
}

function topoRefresh() {
	if (!topoVisible()) { topoStop(); return; }
	var sent = (new Date()).getTime();
	if (topo.refreshBusy && sent - topo.refreshBusy < 15000) { return; }
	topo.refreshBusy = sent;
	ubus_call_nomsg('easyconfig', 'status', {}, function(data) {
		topo.refreshBusy = 0;
		if (!topo.dataTimer) { return; }
		updateStatus(data);
		topoUpdate(data);
	});
	ubus_call_nomsg('easyconfig', 'networks', {}, function(data) {
		if (!topo.dataTimer) { return; }
		topo.nets = (data && data.networks) ? data.networks : [];
		if (topo.data) { topoUpdate(topo.data); }
	});
}

function topoStart() {
	if (!topo.rateTimer) { topo.rateTimer = setInterval(topoTick, TOPO_RATE_MS); }
	if (!topo.dataTimer) {
		topo.dataTimer = setInterval(topoRefresh, TOPO_DATA_MS);
		topoRefresh();
	}
}

function topoStop() {
	clearInterval(topo.rateTimer); topo.rateTimer = null;
	clearInterval(topo.dataTimer); topo.dataTimer = null;
	topo.counters = {};
	topo.rates = {};
	topo.refreshBusy = 0;
}

function updateStatus(data) {
	setValue('system_uptime', formatDuration(data.system_uptime, false));
	setValue('system_uptime_since', ' (od ' + getDateTimeSince(data.system_uptime) + ')');
	setValue('system_load', data.system_load);
	setValue('system_time', data.system_time == '' ? '-' : formatDateTime(data.system_time));
	setValue('wlan_clients', data.wlan_clients + ' &rarr;');
	setValue('lan_clients', data.alllan_clients + ' &rarr;');
	setValue('wan_rx', data.wan_rx == '' ? '-' : '<span class="click" onclick="showbandwidth(\'\',\'\');">' + bytesToSize(data.wan_rx) + '</span>');
	setValue('wan_tx', data.wan_tx == '' ? '-' : '<span class="click" onclick="showbandwidth(\'\',\'\');">' + bytesToSize(data.wan_tx) + '</span>');
	setValue('wan_uptime', formatDuration(data.wan_uptime, false));
	setValue('wan_uptime_since', (data.wan_uptime == '') ? '' : ' (od ' + getDateTimeSince(data.wan_uptime) + ')');
	setValue('wan_up_cnt', (data.wan_up_cnt == '') ? '0' : '<span class="click" onclick="showwanup(\'' + btoa(JSON.stringify(data.wan_ups)) + '\');">' + data.wan_up_cnt + '</span>');
	setValue('wan_ipaddr_status', (data.wan_ipaddr == '') ? '-' : '<span class="click" onclick="showgeolocation();">' + data.wan_ipaddr + '</span>');
	setValue('wan_netmask_status', (data.wan_netmask == '') ? '-' : data.wan_netmask);
	setValue('wan_gateway_status', (data.wan_gateway == '') ? '-' : data.wan_gateway);
	var t = (data.wan_dns).slice(0,2).sort().join('<br>');
	setValue('wan_dns_status', t != '' ? t : '-');
	setDisplay('div_vpn_up_status', data.vpn_up);
	if ((data.sensors).length > 0) {
		var html = '';
		for (var i in data.sensors) {
			for (var j in data.sensors[i]) {
				html += '<div class="row"><div class="col-xs-6 text-right">' + j + '</div>';
				html += '<div class="col-xs-6"><p>' + data.sensors[i][j] + '</p></div></div>';
			}
		}
		setValue('div_status_sensors_addon', html);
		setDisplay('div_status_sensors', true);
	} else {
		setDisplay('div_status_sensors', false);
	}
	showChannelRange(data.wlan_current_channels);

	if ((data.ports).length > 0) {
		for (var idx = 0; idx < (data.ports_swconfig).length; idx++) {
			var idx1 = (data.ports).findIndex(x => x.port === data.ports_swconfig[idx].port);
			if (idx1 > -1) {
				(data.ports).splice(idx1, 1);
			}
			(data.ports).push({'port': ((data.ports_swconfig[idx]).role == 'wan' ? 'wan' : (data.ports_swconfig[idx]).role + (data.ports_swconfig[idx]).id), 'speed': (data.ports_swconfig[idx]).speed, 'macs': -1});
		}
		if ((data.ports).length > 0) {
			physicalports = data.ports;
			portsmapping = data.ports_mapping;
			var sorted;
			if (portsmapping.length > 0) {
				data.ports.forEach(e => {
					var found = portsmapping.find(p => p.port === e.port);
					e.id = found ? found.id : 0;
				});
				sorted = sortJSON(data.ports, 'id', 'asc');
			} else {
				sorted = naturalSortJSON(data.ports, 'port');
			}
			var html = '<center><table><tr>';
			for (var idx = 0; idx < sorted.length; idx++) {
				html += '<td style="padding:5px;text-align:center"' + (sorted[idx].macs > 0 ? ' title="Połączonych klientów: ' + sorted[idx].macs + '"' : '') + '><i data-feather="wire' + (sorted[idx].speed > 0 ? '2' : '1') + '">x</i><br>' + portLabel(sorted[idx].port);
				html += '<br>' + networkspeed(sorted[idx].speed);
				html += '</td>';
				if (((idx + 1) % 6) == 0 && (idx + 1) < sorted.length) {
					html += '</tr><tr>';
				}
			}
			html += '</tr></table></center>';
			setValue('div_status_lan_ports', html);
			feather.replace({'width':36, 'height':36});
			setDisplay('div_status_lan_ports', true);
		} else {
			setDisplay('div_status_lan_ports', false);
		}
	} else {
		setDisplay('div_status_lan_ports', false);
	}
}

function showstatus() {
	netstatStart();
	ubus_call('easyconfig', 'status', {}, function(data) {
		simslot = data.simslot;
		updateStatus(data);

		if (data.mwan3_use_policy) {
			switch (data.mwan3_use_policy) {
				case 'balanced':
					setValue('mwan3_policy', 'Równoważenie obciążenia');
					break;
				case 'wan_wanb':
					setValue('mwan3_policy', 'Przełączanie awaryjne WAN -> WANB');
					break;
				case 'wanb_wan':
					setValue('mwan3_policy', 'Przełączanie awaryjne WANB -> WAN');
					break;
				default:
					setValue('mwan3_policy', data.mwan3_use_policy);
			}

			ubus_call('mwan3', 'status', {}, function(data1) {
				var interfaces = new Object();
				for (var policy in data1.policies.ipv4) {
					if (data.mwan3_use_policy == policy) {
						for (var idx in data1.policies.ipv4[policy]) {
							interfaces[data1.policies.ipv4[policy][idx].interface] = data1.policies.ipv4[policy][idx].percent;
						}
						break;
					}
				}

				html = '';
				for (var i in data1.interfaces) {
					html += '<div class="row"><div class="col-xs-3 text-right">' + i + '</div>';
					var css = '';
					var status1 = '';
					var status2 = '';
					var status3 = (interfaces[i] === undefined ? '-' : interfaces[i] + '%');
					switch (data1.interfaces[i].status) {
						case 'online':
							css = ' style="color:var(--ec-success)";';
							status1 = 'Dostępny';
							status2 = formatDuration(data1.interfaces[i].online, true) + '<span class="visible-xs oneline"></span> (od ' + formatDateTime(timestampToDate(Date.now()/1000 - data1.interfaces[i].online)) + ')';
							break;
						case 'offline':
							css = ' style="color:var(--ec-danger)";';
							status1 = 'Niedostępny';
							status2 = 'przestój ' + formatDuration(data1.interfaces[i].offline, true) + '<span class="visible-xs oneline"></span> (od ' + formatDateTime(timestampToDate(Date.now()/1000 - data1.interfaces[i].offline)) + ')';
							break;
						case 'notracking':
							status1 = 'Bez śledzenia';
							if (data1.interfaces[i].uptime > 0) {
								css = ' style="color:var(--ec-success)";';
								status2 = formatDuration(data1.interfaces[i].uptime, true) + '<span class="visible-xs oneline"></span> (od ' + formatDateTime(timestampToDate(Date.now()/1000 - data1.interfaces[i].uptime)) + ')';
							} else {
								css = '';
								status2 = '-';
							}
							break;
						default:
							css = '';
							status1 = 'Wyłączony';
							status2 = '-';
					}
					html += '<div class="col-xs-3"><p><span' + css + '>' + status1 + '</span></p></div>';
					html += '<div class="col-xs-3"><p>' + status2 + '</p></div>';
					html += '<div class="col-xs-3"><p>' + status3 + '</p></div>';
					html += '</div>';
				}
				setValue('div_status_mwan3_content', html);
				setDisplay('div_status_mwan3', true);
			});
		} else {
			setDisplay('div_status_mwan3', false);
		}

		topoUpdate(data);
		topoStart();
	});
}

function networkspeed(speed) {
	switch (speed) {
		case 40000:
			return '40Gbps';
		case 25000:
			return '25Gbps';
		case 10000:
			return '10Gbps';
		case 5000:
			return '5Gbps';
		case 2500:
			return '2.5Gbps';
		case 1000:
			return '1Gbps';
		case 100:
			return '100Mbps';
		case 10:
			return '10Mbps';
		default:
			return '-';
	}
}

function showsystem() {
	ubus_call('easyconfig', 'system', {}, function(data) {
		setValue('firmware_version', data.version);
		setValue('gui_version', data.gui_version);
		setValue('model', data.model == '' ? '-' : data.model);
		if (data.mac != '') {
			setValue('system_mac', (data.mac).toUpperCase());
			setDisplay('div_system_mac', true);
		} else {
			setDisplay('div_system_mac', false);
		}
		if (data.sn != '') {
			setValue('system_sn', data.sn);
			setDisplay('div_system_sn', true);
		} else {
			setDisplay('div_system_sn', false);
		}
		var theme = getCookie('easyconfig_darkmode');
		if (theme == '') { theme = 2; }
		setValue('theme', theme);
	});
}

function showModemInfo() {
	if (!config.services.hasModem) { return; }
	ubus_call('easyconfig', 'modeminfo', {}, function(data) {
		setValue('modem_vendor', data.vendor ? data.vendor : '-');
		setValue('modem_model', data.product ? data.product : '-');
		setValue('modem_revision', data.revision ? data.revision : '-');
		setValue('modem_imei', data.imei ? data.imei : '-');
		setValue('modem_iccid', data.iccid ? data.iccid : '-');
		setValue('modem_imsi', data.imsi ? data.imsi : '-');
		if (data.simslot.hasOwnProperty('active')) {
			var e = removeOptions('modem_simslot');
			var arr = sortJSON(data.simslot.slots, 'index', 'asc');
			for (var idx = 0; idx < arr.length; idx++) {
				addOption(e, arr[idx]['value'], arr[idx]['description']);
			}
			setValue('modem_simslot', data.simslot.active);
			setDisplay('div_modem_simslot', true);
		} else {
			setDisplay('div_modem_simslot', false);
		}
	});
}

function cancelmodemsettings() {
	setDisplay('div_modemsettings', false);
}

function savemodemsettings() {
	cancelmodemsettings();

	var cmd = [];
	cmd.push('uci set easyconfig.modem.device=' + getValue('modemsettings_modem_device'));
	cmd.push('uci set easyconfig.modem.force_qmi=' + (getValue('modemsettings_modem_force_qmi') ? '1' : '0'));
	cmd.push('uci set easyconfig.modem.force_plmn=' + (getValue('modemsettings_modem_force_plmn') ? '1' : '0'));
	cmd.push('uci set easyconfig.sms.storage=' + getValue('modemsettings_sms_storage'));
	cmd.push('uci set easyconfig.sms.join=' + (getValue('modemsettings_sms_join') ? '1' : '0'));
	cmd.push('uci set easyconfig.ussd.raw_input=' + (getValue('modemsettings_ussd_raw_input') ? '1' : '0'));
	cmd.push('uci set easyconfig.ussd.raw_output=' + getValue('modemsettings_ussd_raw_output'));
	cmd.push('uci commit easyconfig');
	execute(cmd, showsystem);
}

function modemsettings() {
	ubus_call('easyconfig', 'modemsettings', {}, function(data) {
		setValue('modemsettings_modem_device', data.modem_device);
		setValue('modemsettings_modem_force_qmi', data.modem_force_qmi == 1);
		setValue('modemsettings_modem_force_plmn', data.modem_force_plmn == 1);
		setValue('modemsettings_sms_storage', data.sms_storage);
		setValue('modemsettings_sms_join', data.sms_join);
		setValue('modemsettings_ussd_raw_input', data.ussd_raw_input == 1);
		setValue('modemsettings_ussd_raw_output', data.ussd_raw_output);
		setDisplay('div_modemsettings', true);
	});
}

function modemat() {
	setDisplay('div_modemat', true);
	var e = document.getElementById('modemat_cmd');
	e.focus();
	var val = e.value;
	e.value = '';
	e.value = val;
}

function sendmodemat() {
	var atcmd = getValue('modemat_cmd');
	if (atcmd == '') {
		document.getElementById('modemat_cmd').focus();
		return;
	}
	atcmd = atcmd.replace(/\$/g, '\\$');
	atcmd = atcmd.replace(/\^/g, '\\^');
	atcmd = atcmd.replace(/"/g, '\\"');

	var cmd = [];
	cmd.push('#!/bin/sh');
	cmd.push('MODEM=$(/usr/share/easyconfig/modem/detect.sh)');
	cmd.push('ATLOCK="flock -x /tmp/at_cmd_lock"');
	cmd.push('$ATLOCK chat -t 3 -e ABORT "ERROR" \'\' "' + atcmd + '" OK >> $MODEM < $MODEM');
	cmd.push('RET=$?');
	cmd.push('rm -- "$0"');
	cmd.push('exit $RET');
	cmd.push('');
	var filename = '/tmp/' + getRandomString();
	ubus_call('file', 'write', { 'path': filename, 'data': cmd.join('\n') }, function(data) {
		ubus_call('file', 'exec', { 'command': 'sh', 'params': [ filename ] }, function(data1) {
			if (!data1.stderr) {
				if (data1.code == 3) {
					data1.stderr = 'Przekroczono czas oczekiwania na odpowiedź z modemu';
				} else {
					data1.stderr = 'Brak odpowiedzi z modemu';
				}
			}
			setValue('modemat_output', (data1.stderr).replace(/\n/g,'<br>'));
			document.getElementById('modemat_cmd').focus();
		});
	});
}

function closemodemat() {
	setDisplay('div_modemat', false);
}

function modembands4g() {
	closemodembands4g();
	ubus_call('file', 'exec', { 'command': 'modemband.sh', 'params': [ 'json' ] }, function(data) {
		if (data.code == 0) {
			var modem = null;
			try {
				modem = JSON.parse(data.stdout);
			} catch (e) {}
			if (!modem || modem.error) {
				showMsg('Obsługa pasm LTE nie jest dostępna');
				return;
			}
			var arr = sortJSON(modem.supported, 'band', 'asc');
			var html = '<div class="form-group">';
			for (var idx = 0; idx < arr.length; idx++) {
				html += '<label for="modembands_band_4g_' + arr[idx].band + '" class="col-xs-3 col-sm-2 control-label">B' + arr[idx].band + '</label> \
						<div class="col-xs-9 col-sm-4"> \
						<label class="switch"><input data-band=' + arr[idx].band + ' id="modembands_band_4g_' + arr[idx].band + '" type="checkbox" class="band_4g"><div class="slider round"></div></label> \
						<span class="control-label labelleft">' + arr[idx].txt + '</span> \
						</div>';
			}
			html += '</div>';
			setValue('modembands_bands_4g', html);

			arr = modem.enabled;
			for (var idx = 0; idx < arr.length; idx++) {
				var e = document.getElementById('modembands_band_4g_' + arr[idx]);
				if (e)
					e.checked = 1;
			}
			setDisplay('div_modembands4g', true);
		}
	})
}

function savemodembands4g() {
	closemodembands4g();
	var bands = '';
	(document.querySelectorAll('.band_4g')).forEach((e) => {
		if (e.checked) {
			bands += e.getAttribute('data-band') + ' ';
		}
	})
	if (bands == '') {
		bands = 'default';
	}

	var cmd = [];
	cmd.push('modemband.sh setbands "' + bands + '"');
	execute(cmd, modembands4g);
}

function defaultmodembands4g() {
	closemodembands4g();
	execute(['modemband.sh setbands default'], modembands4g);
}

function closemodembands4g() {
	setDisplay('div_modembands4g', false);
}

function modembands5gnsa() {
	closemodembands5gnsa();
	ubus_call('file', 'exec', { 'command': 'modemband.sh', 'params': [ 'json' ] }, function(data) {
		if (data.code == 0) {
			var modem = null;
			try {
				modem = JSON.parse(data.stdout);
			} catch(e) {}
			if (!modem || modem.error || (modem.supported5gnsa).length == 0) {
				showMsg('Obsługa pasm 5G NSA nie jest dostępna');
				return;
			}
			var arr = sortJSON(modem.supported5gnsa, 'band', 'asc');
			var html = '<div class="form-group">';
			for (var idx = 0; idx < arr.length; idx++) {
				html += '<label for="modembands_band_5gnsa_' + arr[idx].band + '" class="col-xs-3 col-sm-2 control-label">n' + arr[idx].band + '</label> \
						<div class="col-xs-9 col-sm-4"> \
						<label class="switch"><input data-band=' + arr[idx].band + ' id="modembands_band_5gnsa_' + arr[idx].band + '" type="checkbox" class="band_5gnsa"><div class="slider round"></div></label> \
						<span class="control-label labelleft">' + arr[idx].txt + '</span> \
						</div>';
			}
			html += '</div>';
			setValue('modembands_bands_5gnsa', html);

			arr = modem.enabled5gnsa;
			for (var idx = 0; idx < arr.length; idx++) {
				var e = document.getElementById('modembands_band_5gnsa_' + arr[idx]);
				if (e)
					e.checked = 1;
			}
			setDisplay('div_modembands5gnsa', true);
		}
	});
}

function savemodembands5gnsa() {
	closemodembands5gnsa();
	var bands = '';
	(document.querySelectorAll('.band_5gnsa')).forEach((e) => {
		if (e.checked) {
			bands += e.getAttribute('data-band') + ' ';
		}
	})
	if (bands == '') {
		bands = 'default';
	}

	var cmd = [];
	cmd.push('modemband.sh setbands5gnsa "' + bands + '"');
	execute(cmd, modembands5gnsa);
}

function defaultmodembands5gnsa() {
	closemodembands5gnsa();
	execute(['modemband.sh setbands5gnsa default'], modembands5gnsa);
}

function closemodembands5gnsa() {
	setDisplay('div_modembands5gnsa', false);
}

function modembands5gsa() {
	closemodembands5gsa();
	ubus_call('file', 'exec', { 'command': 'modemband.sh', 'params': [ 'json' ] }, function(data) {
		if (data.code == 0) {
			var modem = null;
			try {
				modem = JSON.parse(data.stdout);
			} catch(e) {}
			if (!modem || modem.error || (modem.supported5gsa).length == 0) {
				showMsg('Obsługa pasm 5G SA nie jest dostępna');
				return;
			}
			var arr = sortJSON(modem.supported5gsa, 'band', 'asc');
			var html = '<div class="form-group">';
			for (var idx = 0; idx < arr.length; idx++) {
				html += '<label for="modembands_band_5gsa_' + arr[idx].band + '" class="col-xs-3 col-sm-2 control-label">n' + arr[idx].band + '</label> \
						<div class="col-xs-9 col-sm-4"> \
						<label class="switch"><input data-band=' + arr[idx].band + ' id="modembands_band_5gsa_' + arr[idx].band + '" type="checkbox" class="band_5gsa"><div class="slider round"></div></label> \
						<span class="control-label labelleft">' + arr[idx].txt + '</span> \
						</div>';
			}
			html += '</div>';
			setValue('modembands_bands_5gsa', html);

			arr = modem.enabled5gsa;
			for (var idx = 0; idx < arr.length; idx++) {
				var e = document.getElementById('modembands_band_5gsa_' + arr[idx]);
				if (e)
					e.checked = 1;
			}
			setDisplay('div_modembands5gsa', true);
		}
	});
}

function savemodembands5gsa() {
	closemodembands5gsa();
	var bands = '';
	(document.querySelectorAll('.band_5gsa')).forEach((e) => {
		if (e.checked) {
			bands += e.getAttribute('data-band') + ' ';
		}
	})
	if (bands == '') {
		bands = 'default';
	}

	var cmd = [];
	cmd.push('modemband.sh setbands5gsa "' + bands + '"');
	execute(cmd, modembands5gsa);
}

function defaultmodembands5gsa() {
	closemodembands5gsa();
	execute(['modemband.sh setbands5gsa default'], modembands5gsa);
}

function closemodembands5gsa() {
	setDisplay('div_modembands5gsa', false);
}

function modem_simslot_save() {
	showDialog('UWAGA: zmiana aktywnego slotu SIM spowoduje rozłączenie połączenia z internetem. Zmienić slot?', 'Nie', 'Tak', oksimslotchange);
}

function oksimslotchange() {
	ubus_call('easyconfig', 'setsimslot', { 'slot': getValue('modem_simslot') }, function(data) {
		showsystem();
	});
}

function restartwan(modal) {
	switch (modal) {
		case '4g':
			closemodembands4g();
			execute(['ifdown wan', 'sleep 3', 'ifup wan'], modembands4g);
			break;
		case '5gnsa':
			closemodembands5gnsa();
			execute(['ifdown wan', 'sleep 3', 'ifup wan'], modembands5gnsa);
			break;
		case '5gsa':
			closemodembands5gsa();
			execute(['ifdown wan', 'sleep 3', 'ifup wan'], modembands5gsa);
			break;
	}
}

var arrmodemaddon = [];

function showModem() {
	if (!config.services.hasModem) { return; }
	ubus_call('easyconfig', 'modem', {}, function(data) {
		if (data.error)
			return;

		arrmodemaddon = [];

		switch (data.registration) {
			case "0":
				setValue('modem_registration', 'Brak sieci');
				break;
			case "1":
				setValue('modem_registration', 'Zalogowana do sieci macierzystej');
				break;
			case "2":
				setValue('modem_registration', 'Wyszukiwanie operatora');
				break;
			case "3":
				setValue('modem_registration', 'Odmowa dostępu');
				break;
			case "5":
				setValue('modem_registration', 'Zalogowana do sieci w roamingu');
				break;
			case "6":
				setValue('modem_registration', 'Zalogowana do sieci macierzystej, tylko SMS');
				break;
			case "7":
				setValue('modem_registration', 'Zalogowana do sieci w roamingu, tylko SMS');
				break;
			default:
				setValue('modem_registration', data.registration == '' ? '-' : data.registration);
		}

		if (data.registration == '1' || data.registration == '5' || data.registration == '6' || data.registration == '7') {
			setValue('modem_signal', data.signal ? data.signal + '%' : '-');

			if (data.signal) {
				var e = document.getElementById('modem_signal_bars');
				removeClasses(e, ['lzero', 'lone', 'ltwo', 'lthree', 'lfour', 'lfive', 'one-bar', 'two-bars', 'three-bars', 'four-bars', 'five-bars']);
				if (data.signal >= 80) {
					addClasses(e, ['lfive', 'five-bars']);
				}
				if (data.signal < 80 && data.signal >= 60) {
					addClasses(e, ['lfour', 'four-bars']);
				}
				if (data.signal < 60 && data.signal >= 40) {
					addClasses(e, ['lthree', 'three-bars']);
				}
				if (data.signal < 40 && data.signal >= 20) {
					addClasses(e, ['ltwo', 'two-bars']);
				}
				if (data.signal < 20 && data.signal > 0) {
					addClasses(e, ['lone', 'one-bar']);
				}
				if (data.signal == 0) {
					addClasses(e, ['lzero', 'one-bar']);
				}
			}

			setValue('modem_operator', data.operator_name ? data.operator_name : '-');
			var mode = (data.mode ? data.mode : '-');
			if (mode.toLowerCase().includes('lte') || mode.toLowerCase().includes('5g')) {
				if (mode.toLowerCase().includes('lte')) {
					mode = (data.mode).split(' ')[0];
				}
				if (mode.toLowerCase().includes('5g')) {
					mode = (data.mode).split(' ')[0] + ' ' + (data.mode).split(' ')[1];
				}
				var count = ((data.mode).match(/\//g) || []).length;
				if (count > 0) {
					mode += ' (' + (count + 1) + 'CA)';
				}
			}
			setValue('modem_mode', mode);

			arrmodemaddon.push({'idx':1, 'key':'Technologia', 'value':data.mode});
			if (data.country) {
				arrmodemaddon.push({'idx':19, 'key':'Kraj', 'value':data.country});
			}
			if (data.operator_mcc && data.operator_mcc != '' && data.operator_mnc && data.operator_mnc != '') {
				arrmodemaddon.push({'idx':20, 'key':'MCC MNC', 'value':data.operator_mcc + ' ' + data.operator_mnc});
			}
			if (data.lac_dec && data.lac_dec > 0) {
				arrmodemaddon.push({'idx':22, 'key':'LAC', 'value':data.lac_dec + ' (' + data.lac_hex + ')'});
			}
			if (data.cid_dec && data.cid_dec > 0) {
				arrmodemaddon.push({'idx':21, 'key':'Cell ID', 'value':data.cid_dec + ' (' + data.cid_hex + ')'});
			}

			if (data.cid_dec && data.cid_dec > 0 && data.operator_mcc == 260) {
				switch (data.operator_mnc) {
					case '01':
					case '02':
					case '03':
					case '06':
						document.getElementById('modem_btsearch').setAttribute('href', 'https://btsearch.pl/stations?mnc=260' + data.operator_mnc + '&q=' + data.cid_dec);
						break;
					default:
						document.getElementById('modem_btsearch').setAttribute('href', 'https://btsearch.pl/stations?q=' + data.cid_dec);
				}
				setDisplay('div_modem_btsearch', true);
			} else {
				setDisplay('div_modem_btsearch', false);
			}
		} else {
			setValue('modem_signal', '-');
			var e = document.getElementById('modem_signal_bars');
			removeClasses(e, ['lzero', 'lone', 'ltwo', 'lthree', 'lfour', 'lfive', 'one-bar', 'two-bars', 'three-bars', 'four-bars', 'five-bars']);
			addClasses(e, ['lzero', 'one-bar']);
			setValue('modem_operator', '-');
			setValue('modem_mode', '-');
			setDisplay('div_modem_btsearch', false);
		}
		if (simslot.hasOwnProperty('active')) {
			for (var idx = 0; idx < simslot.slots.length; idx++) {
				if (simslot.slots[idx].value == simslot.active) {
					arrmodemaddon.push({'idx':9, 'key':'Aktywny slot SIM', 'value':simslot.slots[idx].description});
					break;
				}
			}
		}

		if (data.addon) {
			arrmodemaddon = arrmodemaddon.concat(data.addon);
		}
		setDisplay('div_modem_addon', arrmodemaddon.length > 0);
	});
}

function paramdesc(param, value) {
	var pvalue = parseInt(value.split(' ')[0]);
	var description = '';
	var color = '';
	var title = '';
	switch (param) {
		case 'rssi':
			if (pvalue > -65) { color = 'var(--ec-success)'; description += 'doskonały'; }
			if (pvalue > -75 && pvalue <= -65 ) { color = 'var(--ec-good)'; description += 'dobry'; }
			if (pvalue > -85 && pvalue <= -75 ) { color = 'var(--ec-warning)'; description += 'słaby'; }
			if (pvalue > -95 && pvalue <= -85 ) { color = 'var(--ec-danger)'; description += 'zły'; }
			if (pvalue <= -95) { color = 'var(--ec-danger)'; description += 'bardzo zły'; }
			title += "> -65 dBm doskonały\n";
			title += "> -75 dBm i <= -65 dBm dobry\n";
			title += "> -85 dBm i <= -75 dBm słaby\n";
			title += "> -95 dBm i <= -85 dBm zły\n";
			title += "<= -95 dBm bardzo zły";
			break;
		case 'rsrp':
			if (pvalue >= -80) { color = 'var(--ec-success)'; description += 'doskonały'; }
			if (pvalue >= -90 && pvalue < -80 ) { color = 'var(--ec-good)'; description += 'dobry'; }
			if (pvalue >= -100 && pvalue < -90 ) { color = 'var(--ec-warning)'; description += 'słaby'; }
			if (pvalue < -100) { color = 'var(--ec-danger)'; description += 'zły'; }
			title += "> -80 dBm doskonały\n";
			title += ">= -90 dBm i < -80 dBm dobry\n";
			title += ">= -100 dBm i < -90 dBm słaby\n";
			title += "< -100 dBm zły";
			break;
		case 'rsrq':
			if (pvalue >= -10) { color = 'var(--ec-success)'; description += 'doskonały'; }
			if (pvalue >= -15 && pvalue < -10 ) { color = 'var(--ec-good)'; description += 'dobry'; }
			if (pvalue >= -20 && pvalue < -15 ) { color = 'var(--ec-warning)'; description += 'słaby'; }
			if (pvalue < -20) { color = 'var(--ec-danger)'; description += 'zły'; }
			title += ">= -10 dB doskonały\n";
			title += ">= -15 dB i < -10 dB dobry\n";
			title += ">= -20 dB i < -15 dB słaby\n";
			title += "< -20 dB zły";
			break;
	}
	return ', <span style="color:' + color + '" title="' + title + '">' + description + '</span>';
}

function modemaddon() {
	var htmlco = '';
	var htmlxs = '';
	var html = '';
	var pcc = [];
	var scc1 = [];
	var scc2 = [];
	var scc3 = [];
	var scc4 = [];
	var ulscc = [];
	var sorted = sortJSON(arrmodemaddon, 'idx', 'asc');
	sorted.forEach(function(e) {
		var description = '';
		switch (e.idx) {
			// MODE
			case 1:
				if ((e.value).search(/^LTE B/) > -1 || (e.value).search(/^LTE-A B/) > -1) {
					pcc[1] = (e.value).replace(/^LTE /, '').replace(/^LTE-A /, '');
				}
				if ((e.value).search(/^5G/) > -1) {
					pcc[1] = (e.value).replace(/^5G NSA /, '').replace(/^5G SA /, '');
				}
				break;
			// PCC
			case 30:
				if ((e.value).includes(' @')) {
					pcc[1] = (e.value).split(' @')[0];
					pcc[2] = (e.value).split(' @')[1];
				} else {
					pcc[1] = e.value;
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 31:
				pcc[2] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 32:
				if (typeof pcc[2] === 'undefined') {
					pcc[2] = e.value;
				} else {
					pcc[2] = e.value + ' DL<br>' + pcc[2] + ' UL'
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 33:
				pcc[3] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 34:
				if ((e.key).toLowerCase().includes('earfcn ul')) {
					if (typeof pcc[4] === 'undefined') {
						pcc[4] = e.value + ' UL';
					} else {
						pcc[4] = pcc[4] + ' DL<br>' + e.value + ' UL';
					}
				} else {
					if (typeof pcc[4] === 'undefined') {
						pcc[4] = e.value;
					} else {
						pcc[4] = e.value + ' DL<br>' + pcc[4];
					}
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 35:
				description = paramdesc('rssi', e.value);
				pcc[5] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 36:
				description = paramdesc('rsrp', e.value);
				pcc[6] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 37:
				description = paramdesc('rsrq', e.value);
				pcc[7] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 38:
				if ((e.key).toLowerCase().includes('sinr')) {
					pcc[8] = e.value;
				} else {
					html += createRowForModal(e.key, e.value);
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			// SCC1
			case 50:
				if ((e.value).includes(' @')) {
					scc1[1] = (e.value).split(' @')[0];
					scc1[2] = (e.value).split(' @')[1];
				} else {
					scc1[1] = e.value;
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 52:
				scc1[2] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 53:
				scc1[3] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 54:
				if (!(e.key).toLowerCase().includes('earfcn ul')) {
					scc1[4] = e.value;
				} else {
					html += createRowForModal(e.key, e.value);
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 55:
				description = paramdesc('rssi', e.value);
				scc1[5] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 56:
				description = paramdesc('rsrp', e.value);
				scc1[6] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 57:
				description = paramdesc('rsrq', e.value);
				scc1[7] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 58:
				if ((e.key).toLowerCase().includes('sinr')) {
					scc1[8] = e.value;
				} else {
					html += createRowForModal(e.key, e.value);
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			// SCC2
			case 60:
				if ((e.value).includes(' @')) {
					scc2[1] = (e.value).split(' @')[0];
					scc2[2] = (e.value).split(' @')[1];
				} else {
					scc2[1] = e.value;
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 62:
				scc2[2] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 63:
				scc2[3] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 64:
				if (!(e.key).toLowerCase().includes('earfcn ul')) {
					scc2[4] = e.value;
				} else {
					html += createRowForModal(e.key, e.value);
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 65:
				description = paramdesc('rssi', e.value);
				scc2[5] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 66:
				description = paramdesc('rsrp', e.value);
				scc2[6] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 67:
				description = paramdesc('rsrq', e.value);
				scc2[7] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 68:
				if ((e.key).toLowerCase().includes('sinr')) {
					scc2[8] = e.value;
				} else {
					html += createRowForModal(e.key, e.value);
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			// SCC3
			case 70:
				if ((e.value).includes(' @')) {
					scc3[1] = (e.value).split(' @')[0];
					scc3[2] = (e.value).split(' @')[1];
				} else {
					scc3[1] = e.value;
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 72:
				scc3[2] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 73:
				scc3[3] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 74:
				if (!(e.key).toLowerCase().includes('earfcn ul')) {
					scc3[4] = e.value;
				} else {
					html += createRowForModal(e.key, e.value);
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 75:
				description = paramdesc('rssi', e.value);
				scc3[5] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 76:
				description = paramdesc('rsrp', e.value);
				scc3[6] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 77:
				description = paramdesc('rsrq', e.value);
				scc3[7] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 78:
				if ((e.key).toLowerCase().includes('sinr')) {
					scc3[8] = e.value;
				} else {
					html += createRowForModal(e.key, e.value);
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			// SCC4
			case 80:
				if ((e.value).includes(' @')) {
					scc4[1] = (e.value).split(' @')[0];
					scc4[2] = (e.value).split(' @')[1];
				} else {
					scc4[1] = e.value;
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 82:
				scc4[2] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 83:
				scc4[3] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 84:
				if (!(e.key).toLowerCase().includes('earfcn ul')) {
					scc4[4] = e.value;
				} else {
					html += createRowForModal(e.key, e.value);
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 85:
				description = paramdesc('rssi', e.value);
				scc4[5] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 86:
				description = paramdesc('rsrp', e.value);
				scc4[6] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 87:
				description = paramdesc('rsrq', e.value);
				scc4[7] = e.value + description.replace(', ', '<br>');
				htmlxs += createRowForModal(e.key, e.value + description);
				break;
			case 88:
				if ((e.key).toLowerCase().includes('sinr')) {
					scc4[8] = e.value;
				} else {
					html += createRowForModal(e.key, e.value);
				}
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 150:
				ulscc[1] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 152:
				ulscc[2] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 153:
				ulscc[3] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			case 154:
				ulscc[4] = e.value;
				htmlxs += createRowForModal(e.key, e.value);
				break;
			default:
				if (e.idx < 30) {
					htmlco += createRowForModal((e.key == 'Temperature' ? 'Temperatura' : e.key), e.value);
				} else {
					html += createRowForModal(e.key, e.value);
					htmlxs += createRowForModal(e.key, e.value);
				}
		}
	});
	htmlco += '<div class="visible-xs-block visible-sm-block">' + htmlxs + '</div>';
	if (pcc.length + scc1.length + scc2.length + scc3.length + scc4.length > 0) {
		htmlco += '<div class="margintop hidden-xs hidden-sm">' + html;
		if (pcc.length > 0) {
			pcc[0] = 'PCC';
			for (var idx = 0; idx <= 9; idx++) {
				if (typeof pcc[idx] === 'undefined') { pcc[idx] = '-'; }
			}
			htmlco += createRow9ColForModal(['', 'Pasmo', 'Szerokość', 'PCI', 'EARFCN', 'RSSI', 'RSRP', 'RSRQ', 'SINR']);
			htmlco += createRow9ColForModal(pcc);
		}
		if (scc1.length > 0) {
			scc1[0] = 'SCC1';
			for (var idx = 0; idx <= 9; idx++) {
				if (typeof scc1[idx] === 'undefined') { scc1[idx] = '-'; }
			}
			htmlco += createRow9ColForModal(scc1);
		}
		if (scc2.length > 0) {
			scc2[0] = 'SCC2';
			for (var idx = 0; idx <= 9; idx++) {
				if (typeof scc2[idx] === 'undefined') { scc2[idx] = '-'; }
			}
			htmlco += createRow9ColForModal(scc2);
		}
		if (scc3.length > 0) {
			scc3[0] = 'SCC3';
			for (var idx = 0; idx <= 9; idx++) {
				if (typeof scc3[idx] === 'undefined') { scc3[idx] = '-'; }
			}
			htmlco += createRow9ColForModal(scc3);
		}
		if (scc4.length > 0) {
			scc4[0] = 'SCC4';
			for (var idx = 0; idx <= 9; idx++) {
				if (typeof scc4[idx] === 'undefined') { scc4[idx] = '-'; }
			}
			htmlco += createRow9ColForModal(scc4);
		}
		if (ulscc.length > 0) {
			ulscc[0] = 'UL SCC';
			for (var idx = 0; idx <= 9; idx++) {
				if (typeof ulscc[idx] === 'undefined') { ulscc[idx] = '-'; }
			}
			htmlco += createRow9ColForModal(ulscc);
		}
		htmlco += '</div>';
	}
	showMsg(htmlco);
}

/*****************************************************************************/

function btn_system_reboot() {
	showDialog('Uruchomić urządzenie ponownie?', 'Nie', 'Tak', okreboot);
}

function okreboot() {
	ubus('easyconfig', 'reboot', {}, function(data) {
		currentSession.token = '00000000000000000000000000000000';
		setCookie('easyconfig_token', '', -1);
		setCookie('easyconfig_page', '', -1);
		showMsg('Trwa ponowne uruchomienie urządzenia, może to potrwać kilka minut...', false);
	}, function(status) {
		showMsg('Błąd pobierania danych!', true);
	}, true);
}

function btn_system_firstboot() {
	showDialog('Przywrócić ustawienia domyślne urządzenia?', 'Nie', 'Tak', okfirstboot);
}

function okfirstboot() {
	ubus('file', 'exec', { 'command': 'firstboot', 'params': [ '-r', '-y' ] }, function(data) {
		currentSession.token = '00000000000000000000000000000000';
		setCookie('easyconfig_token', '', -1);
		setCookie('easyconfig_page', '', -1);
		showMsg('Trwa ponowne uruchomienie urządzenia, może to potrwać kilka minut...', false);
	}, function(status) {
		showMsg('Błąd pobierania danych!', true);
	}, true);
}

function fileCall(method, params) {
	return new Promise(function (resolve, reject) {
		ubus('file', method, params, function (reply) {
			var result = reply && reply.result;
			var ok = result && result[0] === 0 && (method !== 'exec' || (result[1] && result[1].code === 0));
			if (ok) {
				resolve(result[1]);
			} else {
				reject(new Error('Błąd ubus: file.' + method));
			}
		}, function(){
			reject(new Error('Brak połączenia z routerem.'));
		}, false);
	});
}

function btn_system_backup() {
	var backup = config.services.cgiio ? okbackup_cgiio : okbackup_legacy;
	showDialog('Utworzyć kopię zapasową ustawień?', 'Nie', 'Tak', backup);
}

async function okbackup_legacy() {
	var path = '/tmp/backup-' + getRandomString() + '.tar.gz';

	showMsg();
	try {
		await fileCall('exec', { command: '/sbin/sysupgrade', params: [ '-u', '-b', path ] })
			.catch(function(){ throw new Error('Błąd tworzenia kopii zapasowej.'); });

		var file = await fileCall('read', { path: path, base64: true });
		if (!file || !file.data) {
			throw new Error('Plik kopii zapasowej jest pusty.');
		}

		var binary = atob(file.data);
		var bytes = new Uint8Array(binary.length);
		for (var i = 0; i < binary.length; i++) {
			bytes[i] = binary.charCodeAt(i);
		}

		var now = new Date();
		var stamp = now.getFullYear() + lz(now.getMonth() + 1) + lz(now.getDate()) + '-' + lz(now.getHours()) + lz(now.getMinutes()) + lz(now.getSeconds());
		var filename = (config.system_hostname || 'OpenWrt') + '-r' + (config.revision ?? '0') + '-' + stamp + '.tgz';

		var url = URL.createObjectURL(new Blob([bytes], { type: 'application/gzip' }));
		var link = document.createElement('a');
		link.href = url;
		link.download = filename;
		document.body.appendChild(link);
		link.click();
		link.remove();
		setTimeout(function(){ URL.revokeObjectURL(url); }, 60000);
	} catch (e) {
		showMsg(e.message, true);
	} finally {
		ubus('file', 'remove', { path: path }, null, null, false);
		closeMsg();
	}
}

function okbackup_cgiio() {
	var now = new Date();
	var stamp = now.getFullYear() + lz(now.getMonth() + 1) + lz(now.getDate()) + '-' + lz(now.getHours()) + lz(now.getMinutes()) + lz(now.getSeconds());
	var filename = (config.system_hostname || 'OpenWrt') + '-r' + (config.revision ?? '0') + '-' + stamp + '.tgz';

	var form = document.createElement('form');
	form.method = 'POST';
	form.action = '/cgi-bin/cgi-exec';

	var fields = {
		sessionid: currentSession.token,
		command: '/sbin/sysupgrade -u -b -',
		filename: filename.replace(/[^A-Za-z0-9.-]/g, '-'),
		mimetype: 'application/gzip'
	};

	Object.keys(fields).forEach(function (name) {
		var input = document.createElement('input');
		input.type = 'hidden';
		input.name = name;
		input.value = fields[name];
		form.appendChild(input);
	});

	document.body.appendChild(form);
	form.submit();
	form.remove();
}

function btn_system_restore(input) {
	var file = input.files[0];
	input.value = '';
	if (!file) { return; }

	showDialog('Przywrócić ustawienia z pliku <b>' + escapeHTML(file.name) + '</b>?', 'Nie', 'Tak', function(){ okrestore(file); });
}

async function okrestore(file) {
	var path = '/tmp/easyconfig-restore-' + getRandomString() + '.tar.gz';

	var form = new FormData();
	form.append('sessionid', currentSession.token);
	form.append('filename', path);
	form.append('filemode', '0600');
	form.append('filedata', file);

	var errorMsg = 'Nie udało się przesłać kopii zapasowej na router.';
	try {
		showMsg('Przesyłanie kopii zapasowej...');
		var response = await fetch('/cgi-bin/cgi-upload', { method: 'POST', body: form });
		if (!response.ok) { throw new Error(); }

		var upload = await response.json();
		if (upload.failure || upload.size !== file.size || !file.size) {
			throw new Error();
		}

		showMsg('Sprawdzanie archiwum...');
		errorMsg = 'Nie udało się odczytać archiwum kopii zapasowej.';
		await fileCall('exec', { command: '/bin/tar', params: [ '-tzf', path ] });

		showMsg('Przywracanie ustawień...');
		errorMsg = 'Nie udało się potwierdzić przywrócenia ustawień. Sprawdź stan routera.';
		await fileCall('exec', { command: '/sbin/sysupgrade', params: [ '-r', path ] });
	} catch (e) {
		showMsg(errorMsg, true);
		return;
	} finally {
		ubus('file', 'remove', { path: path }, null, null, false);
	}

	closeMsg();
	showDialog('Przywrócono ustawienia. Czy zrestartować router teraz?', 'Nie', 'Tak', okreboot);
}

/*****************************************************************************/

function showwatchdog() {
	setDisplay('watchdog_enabled_info', (config.wan_proto == 'none'));

	ubus_call('easyconfig', 'watchdog', {}, function(data) {
		setValue('watchdog_enabled', data.watchdog_enabled);
		setValue('watchdog_dest', data.watchdog_dest);
		setValue('watchdog_period', data.watchdog_period);
		setValue('watchdog_period_count', data.watchdog_period_count);
		setValue('watchdog_delay', data.watchdog_delay);
		setValue('watchdog_action', data.watchdog_action);
		if (data.watchdog_minavgmax != '') {
			setValue('watchdog_min', data.watchdog_minavgmax.split("/")[0] + ' ms');
			setValue('watchdog_avg', data.watchdog_minavgmax.split("/")[1] + ' ms');
			setValue('watchdog_max', data.watchdog_minavgmax.split("/")[2] + ' ms');
			setValue('watchdog_rundate', getDateTimeSince(data.watchdog_rundate) + ' (' + formatDuration(data.watchdog_rundate, true) + ' temu)');
		} else {
			setValue('watchdog_min', '-');
			setValue('watchdog_avg', '-');
			setValue('watchdog_max', '-');
			setValue('watchdog_rundate', '-');
		}
	});
}

function savewatchdog() {
	var watchdog_enabled = getValue('watchdog_enabled');
	if (checkField('watchdog_dest', validateHost)) {return;}
	var watchdog_dest = getValue('watchdog_dest');
	var watchdog_period = getValue('watchdog_period');
	if (validateNumericRange(watchdog_period, 1, 59) != 0) {
		showMsg('Błąd w polu ' + getLabelText('watchdog_period'), true);
		return;
	}
	var watchdog_period_count = getValue('watchdog_period_count');
	if (validateNumericRange(watchdog_period_count, 1, 59) != 0) {
		showMsg('Błąd w polu ' + getLabelText('watchdog_period_count'), true);
		return;
	}
	var watchdog_delay = getValue('watchdog_delay');
	if (validateNumericRange(watchdog_delay, 1, 59) != 0) {
		showMsg('Błąd w polu ' + getLabelText('watchdog_delay'), true);
		return;
	}
	var watchdog_action = getValue('watchdog_action');

	var cmd = [];
	cmd.push('touch /etc/crontabs/root');
	cmd.push('sed -i "/easyconfig_watchdog/d" /etc/crontabs/root');
	if (watchdog_enabled) {
		cmd.push('echo "*/' + watchdog_period + ' * * * * /usr/bin/easyconfig_watchdog.sh ' + (watchdog_delay * 60) + ' 3 ' + watchdog_dest + ' ' + watchdog_period_count + ' ' + watchdog_action + '" >> /etc/crontabs/root');
	}
	cmd.push('/etc/init.d/cron restart');
	cmd.push('uci set easyconfig.watchdog=service');
	cmd.push('uci set easyconfig.watchdog.period=' + watchdog_period);
	cmd.push('uci set easyconfig.watchdog.period_count=' + watchdog_period_count);
	cmd.push('uci set easyconfig.watchdog.delay=' + watchdog_delay);
	cmd.push('uci set easyconfig.watchdog.dest=' + watchdog_dest);
	cmd.push('uci set easyconfig.watchdog.action=' + watchdog_action);
	cmd.push('uci commit easyconfig');

	execute(cmd, showwatchdog);
}

/*****************************************************************************/

function sortJSON(data, key, way) {
	return data.sort(function(a, b) {
		var x = a[key]; var y = b[key];
		if (way === 'asc' ) { return ((x < y) ? -1 : ((x > y) ? 1 : 0)); }
		if (way === 'desc') { return ((x > y) ? -1 : ((x < y) ? 1 : 0)); }
	});
}

function naturalSortJSON(data, key) {
	return data.sort((a, b) => a[key].localeCompare(b[key], undefined, { numeric: true, sensitivity: 'base' }));
}

function sortByIP(data) {
	return data.sort((a, b) => {
		var ipToNum = ip => ip.split('.').reduce((acc, octet) => acc * 256 + Number(octet), 0);
		return ipToNum(a.ip) - ipToNum(b.ip);
	});
}

function formatDuration(s, showsec) {
	if (s === '-') {return '-';}
	if (s === '') {return '-';}
	var d = Math.floor(s/86400),
	    h = Math.floor(s/3600) % 24,
	    m = Math.floor(s/60)%60,
	    s = s % 60;
	var time = d > 0 ? d + 'd ' : '';
	if (time != '') {time += h + 'g '} else {time = h > 0 ? h + 'g ' : ''}
	if (time != '') {time += m + 'm '} else {time = m > 0 ? m + 'm ' : ''}
	if (showsec) {
		time += s + 's';
	} else {
		if (time == '') { time += m + 'm'; }
	}
	return time;
}

var wifiscanresults;

function showsitesurvey() {
	ubus_call('easyconfig', 'wlansifaces', {}, function(data) {
		var n = data.result.length;
		if (n == 0 && !wifiscanresults) {
			setValue('div_sitesurvey_content', '<div class="alert alert-warning">Brak sieci bezprzewodowych lub Wi-Fi jest wyłączone</div>');
		} else {
			for (var idx = 0; idx < n; idx++) {
				ubus_call('easyconfig', 'wifiscan', { 'interface': data.result[idx] }, showsitesurvey_praser);
			}
		}
	});
}

function showsitesurvey_praser(data) {
	var arr = [...new Map((data.result).map(v => [JSON.stringify([v.mac,v.ssid,v.freq,v.signal,v.channel,v.encryption,v.mode1,v.mode2,v.vhtch1,v.vhtch2]), v])).values()];

	var wlan_devices = config.wlan_devices;

	var ts = Date.now()/1000;
	var l = arr.length;
	for (var idx1 = 0; idx1 < l; idx1++) {
		arr[idx1].timestamp = parseInt(ts).toString();
		arr[idx1].ssid = (arr[idx1].ssid).replace(/(?:\\x[\da-fA-F]{2})+/g, function (val) {
			try {
				return decodeURIComponent(val.replace(/\\x/g, '%'));
			} catch (e) {
				return val;
			}
		});
		if (arr[idx1].ssid == '') { arr[idx1].ssid = '<bez nazwy>'; }
		arr[idx1].signal = parseInt(arr[idx1].signal);
		if (isNaN(arr[idx1].signal)) { arr[idx1].signal = -100; }

		if (arr[idx1].channel == "?") {
			for (var i = 0; i < wlan_devices.length; i++) {
				var obj = config[wlan_devices[i]].wlan_channels;
				for (var propt in obj) {
					if (obj[propt][0] == arr[idx1].freq) {
						arr[idx1].channel = propt;
						break;
					}
				}
			}
		}

	}
	if (wifiscanresults) {
		for (var idx = wifiscanresults.length - 1; idx >= 0; idx--) {
			if ((ts - wifiscanresults[idx].timestamp) > 180) {
				wifiscanresults.splice(idx, 1);
			} else {
				for (var idx1 = 0; idx1 < l; idx1++) {
					if (wifiscanresults[idx].mac == arr[idx1].mac) {
						wifiscanresults.splice(idx, 1);
						break;
					}
				}
			}
		}
		wifiscanresults = wifiscanresults.concat(arr);
	} else {
		wifiscanresults = arr;
	}
	sitesurveycallback('');
}

function sitesurveycallbackfilter(filterby) {
	var all = ['all', '2', '5', '6'];
	for (var idx = 0; idx < all.length; idx++) {
		toggleClass('sitesurvey_filter_' + all[idx], 'select-option-active', filterby == all[idx]);
	}
	setCookie('easyconfig_sitesurvey_filterby', filterby);
}

function sitesurveycallback(sortby) {
	var all;
	var filterby = getCookie('easyconfig_sitesurvey_filterby');
	if (filterby == '') { filterby = 'all'; }

	if (sortby == '') {
		sortby = getCookie('easyconfig_sitesurvey_sortby');
		if (sortby == '') { sortby = 'ssid'; }
	} else {
		setCookie('easyconfig_sitesurvey_sortby', sortby);
	}

	var html = '';
	if (wifiscanresults.length > 0) {
		var is_radio2 = 0;
		var is_radio5 = 0;
		var is_radio6 = 0;
		(config.wlan_devices).forEach((item) => {
			for (var channel in config[item].wlan_channels) {
				switch (freq2band(config[item].wlan_channels[channel][0])) {
					case 2:
						is_radio2 = 1;
						break;
					case 5:
						is_radio5 = 1;
						break;
					case 6:
						is_radio6 = 1;
						break;
				}
			}
		})
		html += '<div class="row space">';
		html += '<div class="col-xs-12 space">';
		html += '<span>Filtrowanie:</span>';
		if (is_radio2 + is_radio5 + is_radio6 >= 2) {
			html += '<span id="sitesurvey_filter_all" class="select-option" onclick="sitesurveycallbackfilter(\'all\');sitesurveycallback(\'\');">wszystkie (0)</span>';
		}
		if (is_radio2) {
			html += '<span id="sitesurvey_filter_2" class="select-option" onclick="sitesurveycallbackfilter(\'2\');sitesurveycallback(\'\');">' + hrband(2) + ' (0)</span>';
		}
		if (is_radio5) {
			html += '<span id="sitesurvey_filter_5" class="select-option" onclick="sitesurveycallbackfilter(\'5\');sitesurveycallback(\'\');">' + hrband(5) + ' (0)</span>';
		}
		if (is_radio6) {
			html += '<span id="sitesurvey_filter_6" class="select-option" onclick="sitesurveycallbackfilter(\'6\');sitesurveycallback(\'\');">' + hrband(6) + ' (0)</span>';
		}
		html += '</div>';
		html += '<div class="col-xs-12">';
		html += '<span>Sortowanie po</span>';
		html += '<span id="sitesurvey_sortby_ssid" class="select-option" onclick="sitesurveycallback(\'ssid\');">nazwie</span>';
		html += '<span id="sitesurvey_sortby_mac" class="select-option" onclick="sitesurveycallback(\'mac\');">adresie MAC</span>';
		html += '<span id="sitesurvey_sortby_signal" class="select-option" onclick="sitesurveycallback(\'signal\');">sile sygnału</span>';
		html += '<span id="sitesurvey_sortby_freq" class="select-option" onclick="sitesurveycallback(\'freq\');">kanale</span>';
		html += '<span id="sitesurvey_sortby_timestamp" class="select-option" onclick="sitesurveycallback(\'timestamp\');">widoczności</span>';
		html += '</div></div>';
		html += '<div class="row" id="div_channels2" style="display:none">';
		html += '<div class="col-xs-12"><h3 class="section">Sieci ' + hrband(2) + '</h3><canvas id="channels2" height="400"></canvas></div>';
		html += '</div>';
		html += '<div class="row" id="div_channels5" style="display:none">';
		html += '<div class="col-xs-12"><h3 class="section">Sieci ' + hrband(5) + '</h3></div>';
		html += '<div class="col-xs-12" id="div_channels51"><canvas id="channels51" height="400"></canvas></div>';
		html += '<div class="col-xs-12" id="div_channels52"><canvas id="channels52" height="400"></canvas></div>';
		html += '<div class="col-xs-12" id="div_channels53"><canvas id="channels53" height="400"></canvas></div>';
		html += '</div>';
		html += '<div class="row" id="div_channels6" style="display:none">';
		html += '<div class="col-xs-12"><h3 class="section">Sieci ' + hrband(6) + '</h3></div>';
		html += '<div class="col-xs-12" id="div_channels61"><canvas id="channels61" height="400"></canvas></div>';
		html += '<div class="col-xs-12" id="div_channels62"><canvas id="channels62" height="400"></canvas></div>';
		html += '<div class="col-xs-12" id="div_channels63"><canvas id="channels63" height="400"></canvas></div>';
		html += '<div class="col-xs-12" id="div_channels64"><canvas id="channels64" height="400"></canvas></div>';
		html += '<div class="col-xs-12" id="div_channels65"><canvas id="channels65" height="400"></canvas></div>';
		html += '<div class="col-xs-12" id="div_channels66"><canvas id="channels66" height="400"></canvas></div>';
		html += '<div class="col-xs-12" id="div_channels67"><canvas id="channels67" height="400"></canvas></div>';
		html += '</div>';

		var wlan_devices = config.wlan_devices;
		var ts = Date.now()/1000;
		var sorted = sortJSON(wifiscanresults, sortby, 'asc');
		var rogueap = false;
		var counter_all = 0;
		var counter_2 = 0;
		var counter_5 = 0;
		var counter_6 = 0;
		for (var idx = 0; idx < sorted.length; idx++) {
			counter_all ++;
			switch (freq2band(sorted[idx].freq)) {
				case 2:
					counter_2 ++;
					if (filterby != '2' && filterby != 'all') { continue; }
					break;
				case 5:
					counter_5 ++;
					if (filterby != '5' && filterby != 'all') { continue; }
					break;
				case 6:
					counter_6 ++;
					if (filterby != '6' && filterby != 'all') { continue; }
					break;
			}

			rogueap = false;
			for (var i = 0; i < wlan_devices.length; i++) {
				if (config[wlan_devices[i]].wlan_ssid === sorted[idx].ssid) {
					rogueap = true;
					break;
				}
			}

			html += '<hr><div class="row' + (rogueap ? ' text-danger' : '') + '">';
			html += '<div class="col-xs-6">';
			html += '<h4><span class="wordbreak">' + escapeHTML(sorted[idx].ssid) + '</span></h4>';
			html += sorted[idx].mac;

			var vendor = getVendor(sorted[idx].mac);
			if (vendor) { html += '<br>' + vendor; }
			if (parseInt(ts - sorted[idx].timestamp) > 0) {html += '<br>widoczność ' + formatDuration(parseInt(ts - sorted[idx].timestamp), true) + ' temu';}
			if (rogueap) { html += '<br>Wrogi AP'; }
			html += '</div>';
			html += '<div class="col-xs-6 text-right">';
			html += 'RSSI ' + sorted[idx].signal + ' dBm';
			html += '<br>Kanał ' + sorted[idx].channel + ' (' + (sorted[idx].freq/1000).toFixed(3) + ' GHz)';
			html += (sorted[idx].encryption ? '<br><span class="hidden-vxs">Szyfrowanie </span>' + sorted[idx].encryption : '');
			var mode = '802.11' + sorted[idx].mode1 + (sorted[idx].mode2 != '' ? ', ' + sorted[idx].mode2 : '');
			switch (sorted[idx].mode1) {
				case 'n':
					html += '<br>Wi-Fi 4 (' + mode + ')';
					break;
				case 'ac':
					html += '<br>Wi-Fi 5 (' + mode + ')';
					break;
				case 'ax':
					html += '<br>Wi-Fi 6' + (freq2band(sorted[idx].freq) == 6 ? 'E' : '') + ' (' + mode + ')';
					break;
				case 'be':
					html += '<br>Wi-Fi 7 (' + mode + ')';
					break;
				default:
					html += '<br>' + mode;
			}
			html += (sorted[idx].uptime ? '<br><span class="hidden-vxs">Czas działania </span>' + formatDuration(sorted[idx].uptime, false) : '');
			if (sorted[idx].bssload > -1) { html += '<br>Liczba klientów: ' + sorted[idx].bssload; }
			html += '</div></div>';
		}
	} else {
		html += '<div class="alert alert-warning">Brak sieci bezprzewodowych lub Wi-Fi jest wyłączone</div>';
	}
	setValue('div_sitesurvey_content', html);

	if (wifiscanresults.length > 0) {
		var surveydata2 = [];
		var surveydata51 = [];
		var surveydata52 = [];
		var surveydata53 = [];
		var surveydata61 = [];
		var surveydata62 = [];
		var surveydata63 = [];
		var surveydata64 = [];
		var surveydata65 = [];
		var surveydata66 = [];
		var surveydata67 = [];
		for (var idx = 0; idx < wifiscanresults.length; idx++) {
			switch (freq2band(wifiscanresults[idx].freq)) {
				case 2:
					if (filterby != '2' && filterby != 'all') { continue; }
					break;
				case 5:
					if (filterby != '5' && filterby != 'all') { continue; }
					break;
				case 6:
					if (filterby != '6' && filterby != 'all') { continue; }
					break;
			}

			var a = {};
			a['mac'] = wifiscanresults[idx].mac;
			a['ssid'] = wifiscanresults[idx].ssid;
			a['signal'] = wifiscanresults[idx].signal;
			if (a['signal'] < -100) { continue; }
			a['channel'] = parseInt(wifiscanresults[idx].channel);
			a['vhtch1'] = parseInt(wifiscanresults[idx].vhtch1);
			a['vhtch2'] = parseInt(wifiscanresults[idx].vhtch2);
			a['width'] = wifiscanresults[idx].mode2;
			switch (freq2band(wifiscanresults[idx].freq)) {
				case 2:
					surveydata2.push(a);
					break;
				case 5:
					if (a['channel'] >= 149) {
						surveydata53.push(a);
					} else if (a['channel'] >= 100) {
						surveydata52.push(a);
					} else if (a['channel'] >= 36) {
						surveydata51.push(a);
					}
					if (wifiscanresults[idx].mode2 == 'VHT80+80') {
						var a = {};
						a['mac'] = wifiscanresults[idx].mac;
						a['signal'] = parseInt(wifiscanresults[idx].signal);
						if (a['signal'] < -100) {continue;}
						a['channel'] = 0;
						a['vhtch1'] = parseInt(wifiscanresults[idx].vhtch2);
						a['width'] = wifiscanresults[idx].mode2;
						if (a['vhtch1'] >= 149) {
							surveydata53.push(a);
						} else if (a['vhtch1'] >= 100) {
							surveydata52.push(a);
						} else if (a['vhtch1'] >= 36) {
							surveydata51.push(a);
						}
					}
					break;
				case 6:
					if (a['channel'] >= 193) {
						surveydata67.push(a);
					} else if (a['channel'] >= 161) {
						surveydata66.push(a);
					} else if (a['channel'] >= 129) {
						surveydata65.push(a);
					} else if (a['channel'] >= 97) {
						surveydata64.push(a);
					} else if (a['channel'] >= 65) {
						surveydata63.push(a);
					} else if (a['channel'] >= 33) {
						surveydata62.push(a);
					} else if (a['channel'] >= 1) {
						surveydata61.push(a);
					}
					break;
			}

		}
		var len = surveydata2.length;
		setDisplay('div_channels2', (len > 0));
		if (len > 0) {
			wifigraph.draw({band: 2, element: 'channels2', data: surveydata2});
		}
		len = surveydata51.length + surveydata52.length + surveydata53.length;
		setDisplay('div_channels5', (len > 0));
		if (len > 0) {
			wifigraph.draw({band: 51, element: 'channels51', data: surveydata51});
			wifigraph.draw({band: 52, element: 'channels52', data: surveydata52});
			wifigraph.draw({band: 53, element: 'channels53', data: surveydata53});
		}
		len = surveydata61.length + surveydata62.length + surveydata63.length +
			surveydata64.length + surveydata65.length + surveydata66.length + surveydata67.length;
		setDisplay('div_channels6', (len > 0));
		if (len > 0) {
			wifigraph.draw({band: 61, element: 'channels61', data: surveydata61});
			wifigraph.draw({band: 62, element: 'channels62', data: surveydata62});
			wifigraph.draw({band: 63, element: 'channels63', data: surveydata63});
			wifigraph.draw({band: 64, element: 'channels64', data: surveydata64});
			wifigraph.draw({band: 65, element: 'channels65', data: surveydata65});
			wifigraph.draw({band: 66, element: 'channels66', data: surveydata66});
			wifigraph.draw({band: 67, element: 'channels67', data: surveydata67});
		}

		all = ['ssid', 'mac', 'signal', 'freq', 'timestamp'];
		for (var idx = 0; idx < all.length; idx++) {
			toggleClass('sitesurvey_sortby_' + all[idx], 'select-option-active', sortby == all[idx]);
		}

		if (is_radio2 + is_radio5 + is_radio6 >= 2) {
			setValue('sitesurvey_filter_all', 'wszystkie (' + counter_all + ')');
		}
		if (is_radio2) {
			setValue('sitesurvey_filter_2', hrband(2) + ' (' + counter_2 + ')');
		}
		if (is_radio5) {
			setValue('sitesurvey_filter_5', hrband(5) + ' (' + counter_5 + ')');
		}
		if (is_radio6) {
			setValue('sitesurvey_filter_6', hrband(6) + ' (' + counter_6 + ')');
		}
		sitesurveycallbackfilter(filterby);
	}
}

function getVendor(mac) {
    var hex = String(mac).replace(/[^0-9a-fA-F]/g, "").toUpperCase();
    if (!manuf || hex.length < 6) { return null; }
    var i = manuf.o[hex.slice(0, 6)];
    return i === undefined ? null : manuf.v[i];
}

var wifigraph = {
	axisTop: 10,
	axisRight: 5,
	axisBottom: 20,
	axisLeft: 40,
	ch2: [1,2,3,4,5,6,7,8,9,10,11,12,13],
	ch51: [36,40,44,48,52,56,60,64],
	ch52: [100,104,108,112,116,120,124,128,132,136,140,144],
	ch53: [149,153,157,161,165,169,173],
	ch61: [1,5,9,13,17,21,25,29],
	ch62: [33,37,41,45,49,53,57,61],
	ch63: [65,69,73,77,81,85,89,93],
	ch64: [97,101,105,109,113,117,121,125],
	ch65: [129,133,137,141,145,149,153,157],
	ch66: [161,165,169,173,177,181,185,189],
	ch67: [193,197,201,205,209,213,217,221,225,229],

	getX: function (graph, channel) {
		switch (graph.band) {
			case 2:
				return ((channel + 1) * graph.width) / 16 + wifigraph.axisLeft;
			case 51:
				return ((channel - 34) * graph.width) / 32 + wifigraph.axisLeft;
			case 52:
				return ((channel - 98) * graph.width) / 48 + wifigraph.axisLeft;
			case 53:
				return ((channel - 147) * graph.width) / 28 + wifigraph.axisLeft;
			case 61:
				return ((channel + 1) * graph.width) / 32 + wifigraph.axisLeft;
			case 62:
				return ((channel - 32) * graph.width) / 30 + wifigraph.axisLeft;
			case 63:
				return ((channel - 64) * graph.width) / 30 + wifigraph.axisLeft;
			case 64:
				return ((channel - 96) * graph.width) / 30 + wifigraph.axisLeft;
			case 65:
				return ((channel - 128) * graph.width) / 30 + wifigraph.axisLeft;
			case 66:
				return ((channel - 160) * graph.width) / 30 + wifigraph.axisLeft;
			case 67:
				return ((channel - 192) * graph.width) / 38 + wifigraph.axisLeft;
		}
	},

	getY: function(graph, signal) {
		return ((((-1 * signal) - 30) * graph.height) / 70) + wifigraph.axisTop;
	},

	frame: function (graph) {
		var ctx = graph.context;
		var color = rgb2hex(getProperty('color'));
		ctx.strokeStyle = '#c0c0c0';
		ctx.lineWidth = 0.5;
		ctx.beginPath();
		ctx.moveTo(wifigraph.axisLeft, wifigraph.axisTop);
		ctx.lineTo(wifigraph.axisLeft + graph.width, wifigraph.axisTop);
		ctx.lineTo(wifigraph.axisLeft + graph.width, wifigraph.axisTop + graph.height);
		ctx.lineTo(wifigraph.axisLeft, wifigraph.axisTop + graph.height);
		ctx.lineTo(wifigraph.axisLeft, wifigraph.axisTop);
		ctx.stroke();
		ctx.fillStyle = color;
		ctx.textAlign = 'right';
		for (var i = -30; i >= -100; i-=10) {
			var y = wifigraph.getY(graph, i);
			ctx.beginPath();
			ctx.moveTo(wifigraph.axisLeft, y);
			ctx.lineTo(wifigraph.axisLeft + graph.width, y);
			ctx.stroke();
			ctx.fillText(i, wifigraph.axisLeft - 5, y + 5, wifigraph.axisLeft);
		}

		var ch;
		switch (graph.band) {
			case 2:
				ch = wifigraph.ch2;
				break;
			case 51:
				ch = wifigraph.ch51;
				break;
			case 52:
				ch = wifigraph.ch52;
				break;
			case 53:
				ch = wifigraph.ch53;
				break;
			case 61:
				ch = wifigraph.ch61;
				break;
			case 62:
				ch = wifigraph.ch62;
				break;
			case 63:
				ch = wifigraph.ch63;
				break;
			case 64:
				ch = wifigraph.ch64;
				break;
			case 65:
				ch = wifigraph.ch65;
				break;
			case 66:
				ch = wifigraph.ch66;
				break;
			case 67:
				ch = wifigraph.ch67;
				break;
		}
		var oldwidth = 0;
		ctx.textAlign = 'center';
		for (var i = 0; i < ch.length ; i++) {
			var x = wifigraph.getX(graph, ch[i]);
			ctx.beginPath();
			ctx.moveTo(x, wifigraph.axisTop);
			ctx.lineTo(x, wifigraph.axisTop + graph.height);
			ctx.stroke();
			if (oldwidth < x) {
				var band = graph.band;
				if (graph.band > 50) { band = 5; }
				if (graph.band > 60) { band = 6; }
				ctx.fillStyle = color;
				for (var idx = 0; idx < (config.wlan_current_channels).length; idx++) {
					if (freq2band(config.wlan_current_channels[idx].freq) == band) {
						if (ch[i] >= config.wlan_current_channels[idx].min && ch[i] <= config.wlan_current_channels[idx].max) {
							ctx.fillStyle = 'red';
							break;
						}
					}
				}
				ctx.fillText(ch[i], x, wifigraph.axisTop + graph.height + 15);
				oldwidth = x + ctx.measureText(ch[i]).width;
			}
		}
	},

	plot: function (graph) {
		var ctx = graph.context;
		var data = sortJSON(graph.data, 'signal', 'desc');

		ctx.textAlign = 'center';
		ctx.lineWidth = 1.5;
		for (var i = 0; i < data.length; i++) {

			var x1, x11, x2, x22;
			var width = data[i].width;

			if (width == 'HT40-' || width == 'HE40-') {
				x1 = wifigraph.getX(graph, data[i].channel - 6);
				x11 = wifigraph.getX(graph, data[i].channel - 5);
			} else if (width == 'VHT40' || width == 'HE40' || width == 'EHT40') {
				x1 = wifigraph.getX(graph, data[i].vhtch1 - 4);
				x11 = wifigraph.getX(graph, data[i].vhtch1 - 3);
			} else if (width == 'VHT80' || width == 'VHT80+80' || width == 'HE80' || width == 'EHT80') {
				x1 = wifigraph.getX(graph, data[i].vhtch1 - 8);
				x11 = wifigraph.getX(graph, data[i].vhtch1 - 7);
			} else if (width == 'VHT160' || width == 'HE160' || width == 'EHT160') {
				x1 = wifigraph.getX(graph, data[i].vhtch2 - 16);
				x11 = wifigraph.getX(graph, data[i].vhtch2 - 15);
			} else {
				x1 = wifigraph.getX(graph, data[i].channel - 2);
				x11 = wifigraph.getX(graph, data[i].channel - 1);
			}

			if (width == 'HT40+' || width == 'HE40+') {
				x2 = wifigraph.getX(graph, data[i].channel + 6);
				x22 = wifigraph.getX(graph, data[i].channel + 5);
			} else if (width == 'VHT40' || width == 'HE40' || width == 'EHT40') {
				x2 = wifigraph.getX(graph, data[i].vhtch1 + 4);
				x22 = wifigraph.getX(graph, data[i].vhtch1 + 3);
			} else if (width == 'VHT80' || width == 'VHT80+80' || width == 'HE80' || width == 'EHT80') {
				x2 = wifigraph.getX(graph, data[i].vhtch1 + 8);
				x22 = wifigraph.getX(graph, data[i].vhtch1 + 7);
			} else if (width == 'VHT160' || width == 'HE160' || width == 'EHT160') {
				x2 = wifigraph.getX(graph, data[i].vhtch2 + 16);
				x22 = wifigraph.getX(graph, data[i].vhtch2 + 15);
			} else {
				x2 = wifigraph.getX(graph, data[i].channel + 2);
				x22 = wifigraph.getX(graph, data[i].channel + 1);
			}

			var y = wifigraph.getY(graph, data[i].signal);

			ctx.fillStyle = string2color(data[i].mac);
			ctx.strokeStyle = ctx.fillStyle;
			ctx.globalAlpha = 0.2;
			ctx.beginPath();
			ctx.moveTo(x1, graph.height + wifigraph.axisTop);
			ctx.lineTo(x11, y);
			ctx.lineTo(x22, y);
			ctx.lineTo(x2, graph.height + wifigraph.axisTop);
			ctx.fill();

			ctx.globalAlpha = 1;
			ctx.stroke();

			if (data[i].channel > 0) {
				var x = wifigraph.getX(graph, data[i].channel);

				ctx.fillText(data[i].ssid, x, y - 15);

				ctx.beginPath();
				ctx.arc(x, y, 4, 0, 2 * Math.PI);
				ctx.stroke();
				ctx.fill();
			}
		}
	},

	draw: function (graph) {
		var canvas = document.getElementById(graph.element);
		if (canvas == null) {
			return;
		}

		var ctx = canvas.getContext('2d', { willReadFrequently: true });
		if (ctx == null) {
			return;
		}

		var positionInfo = document.getElementById('div_' + graph.element).getBoundingClientRect();
		canvas.width = positionInfo.width - 30;

		graph.width = canvas.width - wifigraph.axisRight - wifigraph.axisLeft;
		graph.height = canvas.height - wifigraph.axisTop - wifigraph.axisBottom;

		ctx.font = getProperty('font-size') + ' ' + getProperty('font-family');
		graph.context = ctx;

		wifigraph.frame(graph);
		wifigraph.plot(graph);
	}
};


/*****************************************************************************/

function bytesToSize(bytes) {
	var sizes = ['', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB', 'ZiB', 'YiB'];
	if (bytes == 0) { return '0'; }
	var i = parseInt(Math.floor(Math.log(bytes) / Math.log(1024)));
	var dm = 0;
	if (i == 2) { dm = 1; }
	if (i > 2) { dm = 3; }
	return parseFloat((bytes / Math.pow(1024, i)).toFixed(dm)) + ' ' + sizes[i];
}

var clients = {};
var remote_clients;
var remote_hosts;

function showclients() {
	ubus_call('easyconfig', 'clients', {}, function(data) {
		portsmapping = data.ports_mapping;

		if (data.remote_clients) { remote_clients = data.remote_clients; }
		if (data.remote_hosts) { remote_hosts = data.remote_hosts; }
		clients = data.result;
		clientscallback('');
	});
}

function clientscallbackfilter(filterby) {
	var all = ['active', 'all'];
	for (var idx = 0; idx < all.length; idx++) {
		toggleClass('clients_filter_' + all[idx], 'select-option-active', filterby == all[idx]);
	}
	setCookie('easyconfig_clients_filterby', filterby);
}

function clientscallbackfilterall(filterbyall) {
	var all = ['all', 'day', 'week', 'month', 'year'];
	for (var idx = 0; idx < all.length; idx++) {
		toggleClass('clients_filterall_' + all[idx], 'select-option-active', filterbyall == all[idx]);
	}
	setCookie('easyconfig_clients_filterbyall', filterbyall);
}

function clientscallbackshowtype(showtype) {
	var all = ['table', 'graph'];
	for (var idx = 0; idx < all.length; idx++) {
		toggleClass('clients_showtype_' + all[idx], 'select-option-active', showtype == all[idx]);
	}
	setCookie('easyconfig_clients_showtype', showtype);
}

function clientscallback(sortby) {
	var all;
	var filterby = getCookie('easyconfig_clients_filterby');
	if (filterby == '') { filterby = 'active'; }

	var filterbyall = getCookie('easyconfig_clients_filterbyall');
	if (filterbyall == '') { filterbyall = 'all'; }

	var showtype = getCookie('easyconfig_clients_showtype');
	if (showtype == '') { showtype = 'table'; }

	if (sortby == '') {
		if (filterby == 'active') {
			sortby = getCookie('easyconfig_clients_act_sortby');
		} else {
			sortby = getCookie('easyconfig_clients_all_sortby');
		}
		if (sortby == '') { sortby = 'displayname'; }
	} else {
		if (filterby == 'active') {
			setCookie('easyconfig_clients_act_sortby', sortby);
		} else {
			setCookie('easyconfig_clients_all_sortby', sortby);
		}
	}
	var counter_active = 0;
	var counter_all = 0;
	var counter_all_all = 0;
	var counter_all_day = 0;
	var counter_all_week = 0;
	var counter_all_month = 0;
	var counter_all_year = 0;

	function tformatDate(ts) {
		var d = new Date(ts);
		return '' + d.getFullYear() + lz(d.getMonth() + 1) + lz(d.getDate()) + lz(d.getHours()) + lz(d.getMinutes());
	}

	var now = new Date();
	var sdayago = tformatDate(new Date(now.getTime() - (60*60*24*1*1000)));
	var sweekago = tformatDate(new Date(now.getTime() - (60*60*24*7*1000)));
	var smonthago = tformatDate(new Date(now.getTime() - (60*60*24*30*1000)));
	var syearago = tformatDate(new Date(now.getTime() - (60*60*24*365*1000)));

	var html = '';
	if (clients.length > 0) {
		html += '<div class="row space"><div class="col-xs-9 space">';
		html += '<span>Filtrowanie:</span>';
		html += '<span id="clients_filter_active" class="select-option" onclick="clientscallbackfilter(\'active\');clientscallback(\'\');">aktywni (0)</span>';
		html += '<span id="clients_filter_all" class="select-option" onclick="clientscallbackfilter(\'all\');clientscallback(\'\');">wszyscy (0)</span>';
		html += '</div>';
		html += '<div class="col-xs-3 text-right"><span class="click" title="nowe klienty" onclick="clientsstats();"><i data-feather="bar-chart-2"></i></span></div>';
		if (filterby == 'all') {
			html += '<div class="col-xs-12 space">';
			html += '<span>Pokaż</span>';
			html += '<span id="clients_filterall_day" class="select-option" onclick="clientscallbackfilterall(\'day\');clientscallback(\'\');">z ostatniego dnia (0)</span>';
			html += '<span id="clients_filterall_week" class="select-option" onclick="clientscallbackfilterall(\'week\');clientscallback(\'\');">z ostatniego tygodnia (0)</span>';
			html += '<span id="clients_filterall_month" class="select-option" onclick="clientscallbackfilterall(\'month\');clientscallback(\'\');">z ostatnich 30 dni (0)</span>';
			html += '<span id="clients_filterall_year" class="select-option" onclick="clientscallbackfilterall(\'year\');clientscallback(\'\');">z ostatniego roku (0)</span>';
			html += '<span id="clients_filterall_all" class="select-option" onclick="clientscallbackfilterall(\'all\');clientscallback(\'\');">wszystko (0)</span>';
			html += '</div>'
		} else {
			html += '<div class="col-xs-12 space">';
			html += '<span>Pokaż</span>';
			html += '<span id="clients_showtype_table" class="select-option" onclick="clientscallbackshowtype(\'table\');clientscallback(\'\');">tabelę</span>';
			html += '<span id="clients_showtype_graph" class="select-option" onclick="clientscallbackshowtype(\'graph\');clientscallback(\'\');">wykresy</span>';
			html += '</div>'
		}
		html += '<div class="col-xs-12 space">';
		html += '<span>Sortowanie po</span>';
		html += '<span id="clients_sortby_displayname" class="select-option" onclick="clientscallback(\'displayname\');">nazwie</span>';
		if (filterby == 'active') {
			html += '<span id="clients_sortby_tx" class="select-option" onclick="clientscallback(\'tx\');">wysłano</span>';
			html += '<span id="clients_sortby_rx" class="select-option" onclick="clientscallback(\'rx\');">pobrano</span>';
			html += '<span id="clients_sortby_percent" class="select-option" onclick="clientscallback(\'percent\');">udziale w ruchu</span>';
			html += '<span id="clients_sortby_connected" class="select-option" onclick="clientscallback(\'connected\');">czasie połączenia</span>';
			html += '<span id="clients_sortby_type" class="select-option" onclick="clientscallback(\'type\');">typie połączenia</span>';
			html += '<span id="clients_sortby_ip" class="select-option" onclick="clientscallback(\'ip\');">adresie IP</span>';
		} else {
			html += '<span id="clients_sortby_mac" class="select-option" onclick="clientscallback(\'mac\');">MAC</span>';
			html += '<span id="clients_sortby_last_seen" class="select-option" onclick="clientscallback(\'last_seen\');">ostatniej widoczności</span>';
		}
		html += '</div></div>';

		var clients_conntype = {};
		var clients_typeof = {};
		var clients_capa = {};
		var clients_transfer_total = 0;
		var clients_connected_total = 0;
		var clients_signal = {};
		for (var idx = 0, n = clients.length; idx < n; idx++) {
			if (!clients[idx].active) {
				clients[idx].active_id = -1;
				clients[idx].ip = '';
				clients[idx].tx = 0;
				clients[idx].rx = 0;
				clients[idx].percent = 0;
				clients[idx].connected = 0;
			} else {
				counter_active ++;
				clients[idx].first_seen = '-';
				clients[idx].last_seen = '-';
				if (typeof clients[idx].tx === 'undefined') {
					clients[idx].tx = 0;
					clients[idx].rx = 0;
				}
				if (clients[idx].type == 1) {
					clients_conntype['wire'] = (clients_conntype['wire'] ?? 0) + 1;
				}
				if (clients[idx].type == 2) {
					if (clients[idx].band == '2') {
						clients_conntype['wireless2'] = (clients_conntype['wireless2'] ?? 0) + 1;
					}
					if (clients[idx].band == '5') {
						clients_conntype['wireless5'] = (clients_conntype['wireless5'] ?? 0) + 1;
					}
					if (clients[idx].band == '6') {
						clients_conntype['wireless6'] = (clients_conntype['wireless6'] ?? 0) + 1;
					}
					var capa = 0;
					if (clients[idx].capa >= 4 && clients[idx].capa <= 7) {
						capa = clients[idx].capa;
						if (capa == '6' && clients[idx].band == 6) {
							capa = '6e';
						}
					}
					clients_capa[capa] = (clients_capa[capa] ?? 0) + 1;
					clients_connected_total += clients[idx].connected;

					var lower = Math.floor(parseInt(clients[idx].signal) / 10) * 10;
					var upper = lower + 10;
					var key = '(' + lower.toString() + ' dBm, ' + upper.toString() + ' dBm)';
					clients_signal[key] = (clients_signal[key] || 0) + 1;
				}
				clients_typeof[clients[idx].typeof] = (clients_typeof[clients[idx].typeof] ?? 0) + 1;
				clients_transfer_total += clients[idx].tx + clients[idx].rx;
			}
		}

		if (filterby == 'active') {
			html += '<div id="div_clients_graph"><hr><div class="row">';

			var n = 0;
			if (clients_transfer_total > 0) { n++; }
			if (clients_connected_total > 0) { n++; }
			if (Object.keys(clients_capa).length > 0) { n++; }
			if (Object.keys(clients_signal).length > 0) { n++; }
			if (counter_active > 0) { n++; }
			if (Object.keys(clients_typeof).length > 0) { n++; }

			var idx = 0;
			var colclass = 'col-sm-6';
			if (clients_transfer_total > 0) {
				idx ++;
				if (idx == n && n % 2 !== 0) { colclass = 'col-sm-12'; }
				html += '<div class="col-xs-12 ' + colclass + '">';
				html += '<div id="div_clients_stats_transfer"><canvas id="clients_stats_transfer" height="400"></canvas><div class="text-center text-muted"><em><small>udział w ruchu klientów bezprzewodowych</small></em></div></div>';
				html += '</div>';
			}
			if (clients_connected_total > 0) {
				idx ++;
				if (idx == n && n % 2 !== 0) { colclass = 'col-sm-12'; }
				html += '<div class="col-xs-12 ' + colclass + '">';
				html += '<div id="div_clients_stats_connected"><canvas id="clients_stats_connected" height="400"></canvas><div class="text-center text-muted"><em><small>czas połączenia klientów bezprzewodowych</small></em></div></div>';
				html += '</div>';
			}
			if (Object.keys(clients_capa).length > 0) {
				idx ++;
				if (idx == n && n % 2 !== 0) { colclass = 'col-sm-12'; }
				html += '<div class="col-xs-12 ' + colclass + '">';
				html += '<div id="div_clients_stats_capa"><canvas id="clients_stats_capa" height="400"></canvas><div class="text-center text-muted"><em><small>standard połączenia klientów bezprzewodowych</small></em></div></div>';
				html += '</div>';
			}
			if (Object.keys(clients_signal).length > 0) {
				idx ++;
				if (idx == n && n % 2 !== 0) { colclass = 'col-sm-12'; }
				html += '<div class="col-xs-12 ' + colclass + '">';
				html += '<div id="div_clients_stats_signal"><canvas id="clients_stats_signal" height="400"></canvas><div class="text-center text-muted"><em><small>sygnał klientów bezprzewodowych</small></em></div></div>';
				html += '</div>';
			}
			if (counter_active > 0) {
				idx ++;
				if (idx == n && n % 2 !== 0) { colclass = 'col-sm-12'; }
				html += '<div class="col-xs-12 ' + colclass + '">';
				html += '<div id="div_clients_stats_conntype"><canvas id="clients_stats_conntype" height="400"></canvas><div class="text-center text-muted"><em><small>typ połączenia</small></em></div></div>';
				html += '</div>';
			}
			if (Object.keys(clients_typeof).length > 0) {
				idx ++;
				if (idx == n && n % 2 !== 0) { colclass = 'col-sm-12'; }
				html += '<div class="col-xs-12 ' + colclass + '">';
				html += '<div id="div_clients_stats_typeof"><canvas id="clients_stats_typeof" height="400"></canvas><div class="text-center text-muted"><em><small>typ klienta</small></em></div></div>';
				html += '</div>';
			}
			html += '<div id="div_clients_pie_tooltip" class="tooltip"></div>';
			html += '</div></div>';
		}

		for (var idx = 0, n = clients.length; idx < n; idx++) {
			clients[idx].percent = Math.round((clients[idx].tx + clients[idx].rx) * 100 / clients_transfer_total);
			if (clients[idx].dhcpname == '*') { clients[idx].dhcpname = ''; }
			clients[idx].displayname = (clients[idx].username != '' ? clients[idx].username : (clients[idx].dhcpname != '' ? clients[idx].dhcpname : clients[idx].mac ));
			clients[idx].id = idx;
			if (clients[idx].active) {
				for (var idx1 = 0; idx1 < clients.length; idx1++) {
					if (!clients[idx1].active) {
						if (clients[idx1].mac == clients[idx].mac) {
							clients[idx1].active_id = clients[idx].id;
							clients[idx1].ip = clients[idx].ip;
							clients[idx].first_seen = clients[idx1].first_seen;
							clients[idx].last_seen = clients[idx1].last_seen;
							break;
						}
					}
				}
			} else {
				counter_all ++;
				counter_all_all = counter_all;
				if (clients[idx].last_seen >= sdayago) { counter_all_day ++; }
				if (clients[idx].last_seen >= sweekago) { counter_all_week ++; }
				if (clients[idx].last_seen >= smonthago) { counter_all_month ++; }
				if (clients[idx].last_seen >= syearago) { counter_all_year ++; }
			}
		}
		var any_active = false;
		var any_all = false;
		var sorted;
		if (sortby == 'ip') {
			sorted = sortByIP(clients);
		} else {
			sorted = sortJSON(clients, sortby, 'asc');
		}
		html += '<div id="div_clients_table">';
		for (var idx = 0, n = sorted.length; idx < n; idx++) {
			if (filterby == 'active') {
				if (!sorted[idx].active) { continue; }
				var limitations = '';
				if (sorted[idx].qos.bwup > 0 || sorted[idx].qos.bwdown > 0 || sorted[idx].block > 0) {
					limitations = '<span title="ograniczenia">&#9888;</span>&nbsp;';
				}
				html += '<hr><div class="row">';

				html += '<div class="col-xs-9 visible-xs-block"><span style="color:' + string2color(sorted[idx].mac) + '">&#9608;</span>&nbsp;<span class="click" onclick="hostnameedit(' + sorted[idx].id + ');">' + escapeHTML(sorted[idx].displayname) + '</span></div>';
				html += '<div class="col-xs-3 visible-xs-block text-right"><span class="click" title="menu" onclick="hostmenu(' + sorted[idx].id + ');"><i data-feather="more-vertical"></i></span></div>';
				html += '<div class="col-xs-12 visible-xs-block">' + limitations;
				html += 'MAC: ' + sorted[idx].mac + (sorted[idx].ip == '' ? '' : ', IP: ' + sorted[idx].ip) + ', ';
				if (sorted[idx].type == 1) {
					html += 'przewodowo';
					html += ' ' + portLabel(sorted[idx].port);
					html += ', ' + escapeHTML(sorted[idx].network) + '</div>';
				} else {
					html += 'bezprzewodowo ' + hrband(sorted[idx].band) + ', ' + sorted[idx].signal + ' dBm, ' + escapeHTML(sorted[idx].network) + ', wysłano: ' + bytesToSize(sorted[idx].tx) + ', pobrano: ' + bytesToSize(sorted[idx].rx) + ', ' + sorted[idx].percent + '% udziału w ruchu, połączony ' + formatDuration(sorted[idx].connected, false) + '</div>';
				}

				var title1 = '';
				var title2 = '';
				if (sorted[idx].type == 2) {
					title1 = ' title="' + sorted[idx].percent + '% udziału w ruchu"';
					title2 = ' title="połączony: ' + formatDuration(sorted[idx].connected, false) + '"';
				}
				html += '<div class="col-xs-3 hidden-xs"><span style="color:' + string2color(sorted[idx].mac) + '"' + title1 + '>&#9608;</span>&nbsp;<span class="click" onclick="hostnameedit(' + sorted[idx].id + ');"' + title2 + '>' + escapeHTML(sorted[idx].displayname) + '</span><br>' + escapeHTML(sorted[idx].network) + '</div>';
				html += '<div class="col-xs-3 hidden-xs">' + limitations + '<span title="adres MAC">' + sorted[idx].mac + '</span><br><span title="adres IP">' + sorted[idx].ip + '</span></div>';
				html += '<div class="col-xs-3 hidden-xs" title="sposób połączenia">';
				if (sorted[idx].type == 1) {
					html += 'przewodowo';
					html += '<br>' + portLabel(sorted[idx].port);
					html += '</div>';
					html += '<div class="col-xs-2"></div>';
				} else {
					html += 'bezprzewodowo<br>';
					switch (sorted[idx].band) {
						case 2:
							html += '<span class="topo-band topo-band-2g">' + hrband(sorted[idx].band) + '</span>';
							break;
						case 5:
							html += '<span class="topo-band topo-band-5g">' + hrband(sorted[idx].band) + '</span>';
							break;
						case 6:
							html += '<span class="topo-band topo-band-6g">' + hrband(sorted[idx].band) + '</span>';
							break;
						default:
							html += hrband(sorted[idx].band) + ', ';
					}
					html += ' ' + sorted[idx].signal + ' dBm</div>';
					html += '<div class="col-xs-2 hidden-xs"><span class="click" onclick="showbandwidth(\'' + sorted[idx].mac + '\',\'' + sorted[idx].section + '\');" title="wysłano">&uarr;&nbsp;' + bytesToSize(sorted[idx].tx) + '</span><br><span class="click" onclick="showbandwidth(\'' + sorted[idx].mac + '\',\'' + sorted[idx].section + '\');" title="pobrano">&darr;&nbsp;' + bytesToSize(sorted[idx].rx) + '</span></div>';
				}
				html += '<div class="col-xs-1 hidden-xs text-right"><span class="click" title="menu" onclick="hostmenu(' + sorted[idx].id + ');"><i data-feather="more-vertical"></i></span></div>';

				html += '</div>';
				any_active = true;
			} else {
				if (sorted[idx].active) { continue; }
				var show = false;
				switch (filterbyall) {
					case 'day':
						if (sorted[idx].last_seen >= sdayago) { show = true; }
						break;
					case 'week':
						if (sorted[idx].last_seen >= sweekago) { show = true; }
						break;
					case 'month':
						if (sorted[idx].last_seen >= smonthago) { show = true; }
						break;
					case 'year':
						if (sorted[idx].last_seen >= syearago) { show = true; }
						break;
					default:
						show = true;
				}
				if (show) {
					html += '<hr><div class="row">';
					html += '<div class="col-xs-9"><span class="click" onclick="hostnameedit(' + sorted[idx].id + ');">' + (sorted[idx].active_id > -1 ? '<span title="aktywny" style="color:var(--ec-success)">&#9679;</span>&nbsp;' : '') + escapeHTML(sorted[idx].displayname) + '</span></div>';
					html += '<div class="col-xs-3 text-right"><span class="click" title="menu" onclick="hostmenu(' + sorted[idx].id + ');"><i data-feather="more-vertical"></i></span></div>';
					html += '<div class="col-xs-12">MAC: ' + sorted[idx].mac + ', pierwszy raz: ' + formatDateTime(sorted[idx].first_seen) + (sorted[idx].active_id > -1 ? ', <span style="color:var(--ec-success)">aktywny</span>' : ', ostatni raz: ' + formatDateTime(sorted[idx].last_seen)) + '</div>';
					html += '</div>';
				}
				any_all = true;
			}
		}
		html += '</div>';
	}
	if (filterby == 'active') {
		if (!any_active) {
			html += '<div class="alert alert-warning">Brak połączonych klientów</div>';
		}
	} else {
		if (!any_all) {
			html += '<div class="alert alert-warning">Brak informacji o połączeniach klientów</div>';
		}
	}
	setValue('div_clients_content', html);

	if (clients.length > 0) {
		all = ['displayname', 'tx', 'rx', 'percent', 'connected', 'type', 'ip', 'mac', 'last_seen'];
		for (var idx = 0; idx < all.length; idx++) {
			toggleClass('clients_sortby_' + all[idx], 'select-option-active', sortby == all[idx]);
		}
		all = ['all', 'day', 'week', 'month', 'year'];
		for (var idx = 0; idx < all.length; idx++) {
			toggleClass('clients_filterall_' + all[idx], 'select-option-active', filterbyall == all[idx]);
		}
		all = ['table', 'graph'];
		for (var idx = 0; idx < all.length; idx++) {
			toggleClass('clients_showtype_' + all[idx], 'select-option-active', showtype == all[idx]);
		}
		showIcon();

		setValue('clients_filter_active', 'aktywni (' + counter_active + ')');
		setValue('clients_filter_all', 'wszyscy (' + counter_all + ')');
		if (filterby == 'all') {
			setValue('clients_filterall_day', 'z ostatniego dnia (' + counter_all_day + ')');
			setValue('clients_filterall_week', 'z ostatniego tygodnia (' + counter_all_week + ')');
			setValue('clients_filterall_month', 'z ostatnich 30 dni (' + counter_all_month + ')');
			setValue('clients_filterall_year', 'z ostatniego roku (' + counter_all_year + ')');
			setValue('clients_filterall_all', 'wszystko (' + counter_all_all + ')');
		} else {
			setDisplay('div_clients_table', showtype == 'table');
			setDisplay('div_clients_graph', showtype == 'graph');
		}
		clientscallbackfilter(filterby);

		if (filterby == 'active' && showtype == 'graph') {

			function drawPie(canvasId, containerId, slices, holeRatio) {
				var canvas = document.getElementById(canvasId);
				var container = document.getElementById(containerId);
				var ctx = canvas.getContext('2d');
				var tooltipId = 'div_clients_pie_tooltip';

				if (holeRatio === undefined) { holeRatio = 0; }

				canvas.width = container.getBoundingClientRect().width;
				var cx = canvas.width / 2;
				var cy = canvas.height / 2;
				var radius = Math.min(cx, cy) - 10;
				var inner = radius * holeRatio;
				var total = slices.reduce(function (sum, s) { return sum + s.value; }, 0);
				if (total <= 0) { return; }

				var angle = -Math.PI / 2;
				ctx.strokeStyle = 'white';
				for (var i = 0; i < slices.length; i++) {
					var s = slices[i];
					s.start = angle;
					s.end = angle + 2 * Math.PI * (s.value / total);
					ctx.fillStyle = s.color;
					ctx.beginPath();
					ctx.arc(cx, cy, radius, s.start, s.end, false);
					ctx.arc(cx, cy, inner, s.end, s.start, true);
					ctx.closePath();
					ctx.fill();
					ctx.stroke();
					angle = s.end;
				}

				ctx.strokeStyle = (getCookie('easyconfig_darkmode') == '1' ? 'white' : 'black');
				ctx.beginPath();
				ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
				ctx.stroke();
				ctx.beginPath();
				ctx.arc(cx, cy, inner, 0, 2 * Math.PI);
				ctx.stroke();

				canvas.onmousemove = function (e) {
					var rect = canvas.getBoundingClientRect();
					var dx = (e.clientX - rect.left) * (canvas.width / rect.width) - cx;
					var dy = (e.clientY - rect.top) * (canvas.height / rect.height) - cy;
					var d2 = dx * dx + dy * dy;
					var slice = null;

					if (d2 <= radius * radius && d2 >= inner * inner) { // tylko w obrębie pierścienia
						var a = Math.atan2(dy, dx);
						if (a < -Math.PI / 2) { a += 2 * Math.PI; }
						for (var j = 0; j < slices.length; j++) {
							if (a >= slices[j].start && a < slices[j].end) {
								slice = slices[j];
								break;
							}
						}
					}

					if (!slice) { setDisplay(tooltipId, false); return; }

					var tip = document.getElementById(tooltipId);
					var parent = tip.offsetParent || document.body;
					var pr = parent.getBoundingClientRect();
					tip.style.left = (e.clientX - pr.left + parent.scrollLeft + 15) + 'px';
					tip.style.top  = (e.clientY - pr.top  + parent.scrollTop  + 15) + 'px';
					setValue(tooltipId, slice.label, false);
					setDisplay(tooltipId, true);
				};
				canvas.onmouseleave = function() { setDisplay(tooltipId, false); };
			}

			function objToSlices(obj, names) {
				names = names || {};
				var entries = Object.entries(obj).sort(function (x, y) {
					return x[0] > y[0] ? 1 : (x[0] < y[0] ? -1 : 0);
				});

				var total = 0;
				for (var i = 0; i < entries.length; i++) { total += entries[i][1]; }

				return entries.map(function (entry) {
					var name = names[entry[0]] || entry[0];
					var pct = total > 0 ? (entry[1] * 100 / total).toFixed(1) : '0';
					return {
						value: entry[1],
						color: string2color(name),
						label: name + ': ' + entry[1] + ' (' + pct + '%)'
					};
				});
			}

			var active_clients = sorted.filter(function (c) { return c.active && c.type == 2; });

			if (clients_transfer_total > 0) {
				drawPie('clients_stats_transfer', 'div_clients_stats_transfer',
					active_clients.map(function (c) {
						return {
							value: c.tx + c.rx,
							color: string2color(c.mac),
							label: escapeHTML(c.displayname) + ': transfer ' + bytesToSize(c.tx + c.rx) +
								' (' + c.percent + '% udziału w ruchu), połączony ' + formatDuration(c.connected, false)
						};
					}));
			}

			if (clients_connected_total > 0) {
				drawPie('clients_stats_connected', 'div_clients_stats_connected',
					active_clients.map(function (c) {
						return {
							value: c.connected,
							color: string2color(c.mac),
							label: escapeHTML(c.displayname) + ': połączony ' + formatDuration(c.connected).trim() + ', transfer ' +
								bytesToSize(c.tx + c.rx) + ' (' + c.percent + '% udziału w ruchu)'
						};
					}));
			}

			if (Object.keys(clients_capa).length) {
				drawPie('clients_stats_capa', 'div_clients_stats_capa',
					objToSlices(clients_capa, {
						'0': 'nieznane',
						'4': 'Wi-Fi 4 (802.11n)',
						'5': 'Wi-Fi 5 (802.11ac)',
						'6': 'Wi-Fi 6 (802.11ax)',
						'6e': 'Wi-Fi 6E (802.11ax)',
						'7': 'Wi-Fi 7 (802.11be)'
					}));
			}

			if (Object.keys(clients_signal).length) {
				drawPie('clients_stats_signal', 'div_clients_stats_signal', objToSlices(clients_signal));
			}

			if (counter_active > 0) {
				drawPie('clients_stats_conntype', 'div_clients_stats_conntype',
					objToSlices(clients_conntype, {
						wire: 'Przewodowo',
						wireless2: 'Bezprzewodowo ' + hrband(2),
						wireless5: 'Bezprzewodowo ' + hrband(5),
						wireless6: 'Bezprzewodowo ' + hrband(6)
					}));
			}

			if (Object.keys(clients_typeof).length) {
				drawPie('clients_stats_typeof', 'div_clients_stats_typeof', objToSlices(clients_typeof, defClientTypeOf));
			}
		}
	}
}

function clientsstats() {
	var html = 'Nowe klienty<br><br><div class="text-left">';
	var html1;
	var now = new Date();
	var countdownYear = now.getFullYear();
	var countdownMonth = now.getMonth();
	var cnt;
	var sorted = sortJSON(clients, 'first_seen', 'desc');

	var monthNames = ['styczeń', 'luty', 'marzec', 'kwiecień', 'maj', 'czerwiec', 'lipiec', 'sierpień', 'wrzesień', 'październik', 'listopad', 'grudzień'];

	for (var idx = 0; idx < 12; idx++) {
		var day = new Date(countdownYear, countdownMonth, 1);
		var toDate = formatDateWithoutDay(day);
		var toHumanReadableDate = monthNames[day.getMonth()];
		countdownMonth -= 1;
		if (countdownMonth == -1) {
			countdownMonth = 11;
			countdownYear -= 1;
		}

		cnt = 0;
		html1 = '';
		for (var idx1 = 0; idx1 < sorted.length; idx1++) {
			if (sorted[idx1].active) { continue; }
			if ((sorted[idx1].first_seen).startsWith(toDate)) {
				cnt += 1;
				html1 += createRowForModal(escapeHTML(sorted[idx1].displayname), formatDateTime(sorted[idx1].first_seen));
			}
		}
		html += formatDateTime(toDate) + ' (' + toHumanReadableDate + '): ' + cnt + '<br>';
		html += html1 + '<hr>';
	}
	html += '</div>';
	showMsg(html);
}

var logs;
var logs_hosts = [];

function showclientslogs() {
	ubus_call('easyconfig', 'clientslogs', {}, function(data) {
		logs = sortJSON(data.result, 'id', 'desc');

		var lookup = {};
		var hosts = [];
		for (var idx = 0; idx < logs.length; idx++) {
			var mac = logs[idx].mac;
			if (!(mac in lookup)) {
				lookup[mac] = 1;
				hosts.push({'mac': mac, 'username': logs[idx].username != '' ? logs[idx].username : (logs[idx].dhcpname != '' ? logs[idx].dhcpname : logs[idx].mac)});
			}
		}
		logs_hosts = sortJSON(hosts, 'username', 'asc');

		clientslogscallback(0, 9);
	});
}

function timestampToDate(ts) {
	var d = new Date(ts * 1000);
	return '' + d.getFullYear() + lz(d.getMonth() + 1) + lz(d.getDate()) + lz(d.getHours()) + lz(d.getMinutes()) + lz(d.getSeconds());
}

function clientslogscallback(first, last) {
	var selected = 'all';
	var e = document.getElementById('clientslogs_hosts');
	if (e != null) {
		selected = e.options[e.selectedIndex].value;
	}
	var tmp = getValue('clientslogs_mac');
	if (tmp != '') { selected = tmp; }
	setValue('clientslogs_mac', '');

	var filtered = [];
	if (selected == 'all') {
		filtered = logs;
	} else {
		for (var idx = 0; idx < logs.length ; idx++) {
			if (logs[idx].mac == selected) {
				filtered.push(logs[idx]);
			}
		}
	}

	var html = '';
	if (filtered.length > 0) {
		html += '<div class="form-group row" id="div_clientslogs_hosts">';
		html += '<div class="col-xs-12 col-sm-offset-6 col-sm-6"><select id="clientslogs_hosts" class="form-control" onchange="clientslogscallback(0,9);">';
		html += '<option value="all">Wszyscy</option>';
		for (var idx = 0; idx < logs_hosts.length; idx++) {
			html += '<option value="' + logs_hosts[idx].mac + '">' + escapeHTML(logs_hosts[idx].username) + '</option>';
		}
		html += '</select></div></div>';

		if (selected != 'all') {
			html += '<div class="row space" id="div_timelinelogs"><div class="col-xs-12"><canvas id="timelinelogs" height="100"></canvas></div></div>';
		}

		if (first < 0) { first = 0; }
		if (filtered.length - 1 < last) { last = filtered.length - 1; }
		for (var idx = first; idx <= last; idx++) {
			var title = '';
			if (filtered[idx].desc !== '' && typeof filtered[idx].desc.band !== 'undefined') {
				title = 'Pasmo: ' + hrband(filtered[idx].desc.band) + ', SSID: ' + filtered[idx].desc.ssid;
			}
			html += '<div class="row space">';
			html += '<div class="col-xs-6 col-sm-3">' + formatDateTime(timestampToDate(filtered[idx].id)) + '</div>';
			html += '<div class="col-xs-6 col-sm-3" title="' + title + '">' + (filtered[idx].event == 'connect' ? 'połączenie' : 'rozłączenie') + '</div>';
			html += '<div class="col-xs-12 col-sm-6">' + ((selected != 'all') ? title : (filtered[idx].username != '' ? escapeHTML(filtered[idx].username) : (filtered[idx].dhcpname != '' ? filtered[idx].dhcpname : filtered[idx].mac))) + '</div>';
			html += '</div>';
		}
		html += '<div class="row">';
		html += '<div class="col-xs-4 text-left"><p>' + (first + 1) + ' - ' + (last + 1) + ' z ' + filtered.length + '</p></div>';
		html += '<div class="col-xs-8 text-right">';
		html += '<span class="btn btn-default" onclick="clientslogscallback(0,9);">|&larr;</span>';
		html += '<span class="btn btn-default" onclick="clientslogscallback(' + ((first - 10) < 0 ? '0,9' : (first - 10) + ',' + (first - 1)) + ');">&larr;</span>';
		html += '<span class="btn btn-default" onclick="clientslogscallback(' + ((last + 10) > (filtered.length - 1) ? (filtered.length - 10) + ',' + (filtered.length - 1) : (last + 1) + ',' + (last + 10)) + ');">&rarr;</span>';
		html += '<span class="btn btn-default" onclick="clientslogscallback(' + (filtered.length - 10) + ',' + (filtered.length - 1) + ');">&rarr;|</span>';
		html += '</div>';
		html += '</div>';
	} else {
		html += '<div class="alert alert-warning">Brak historii połączeń</div>';
	}
	setValue('div_clientslogs_content', html);
	if (filtered.length > 0) {
		setValue('clientslogs_hosts', selected);
		if (selected != 'all') {
			var ignorefirst = false;
			var timelinelogs_arr = []; timelinelogs_arr[0] = [];
			var min = filtered[0].id * 1 - 86400;
			var prev = null;
			for (var idx = filtered.length - 1; idx > -1; idx--) {
				if (filtered[idx].id * 1 > min) {
					if (prev !== null) {
						ignorefirst = true;
						timelinelogs_arr[0].push([min * 1000, (prev == 'connect' ? 1 : 0)]);
						prev = null;
					}
					timelinelogs_arr[0].push([filtered[idx].id * 1000, (filtered[idx].event == 'connect' ? 1 : 0)]);
				} else {
					prev = filtered[idx].event;
				}
			}
			staticgraph.draw({element: 'timelinelogs', data: timelinelogs_arr, ignorefirst: ignorefirst, legend: [ { color: getCssVariable('--ec-link', 'blue') } ]});
		}
	}
}

function hostmenu(id) {
	var host = clients.find(obj => obj.id == id);

	var html = escapeHTML(host.displayname) + '<hr>';
	html += '<p><span class="click" onclick="closeMsg();hostinfo(' + (host.active_id > -1 ? host.active_id : host.id) + ');">informacje</span></p>';
	html += '<p><span class="click" onclick="closeMsg();hostnameedit(' + host.id + ');">zmiana nazwy/typu</span></p>';
	if (host.active && host.ip && config.services.pingraw) {
		html += '<p><span class="click" onclick="closeMsg();hostping(' + host.id + ');">ping</span></p>';
	}
	if (host.type == 2 && host.active) {
		html += '<p><span class="click" onclick="closeMsg();askhostdisconnect(' + host.id + ');">rozłącz</span></p>';
	}
	html += '<p><span class="click" onclick="closeMsg();hostblock(' + host.id + ');">blokady</span></p>';
	if (config.services.nftqos) {
		html += '<p><span class="click" onclick="closeMsg();hostqos(' + host.id + ');">limity</span></p>';
	}
	if (config.lan_dhcp_enabled) {
		html += '<p><span class="click" onclick="closeMsg();hostip(' + host.id + ');">statyczny adres IP</span></p>';
	}
	html += '<p><span class="click" onclick="closeMsg();hostlogs(' + host.id + ');">historia połączeń &rarr;</span></p>';
	html += '<p><span class="click" onclick="closeMsg();hostqueries(' + host.id + ');">zapytania DNS &rarr;</span></p>';
	if (host.type == 2) {
		html += '<p><span class="click" onclick="closeMsg();hoststatistics(' + host.id + ',\'d\',30);">transfer z ostatnich 30 dni</span></p>';
		html += '<p><span class="click" onclick="closeMsg();hoststatistics(' + host.id + ',\'m\',0);">transfer miesięczny</span></p>';
		html += '<p><span class="click" onclick="closeMsg();hoststatistics(' + host.id + ',\'y\',0);">transfer roczny</span></p>';
	}
	html += '<hr><p><span class="click" onclick="closeMsg();hostremovedata(' + host.id + ');">usuwanie danych</span></p>';
	showMsg(html);
}

function hostping(id) {
	var host = clients.find(obj => obj.id == id);

	ubus_call('file', 'exec', { 'command': '/usr/bin/pingraw', 'params': [ host.ip ] }, function(data) {
		var result;
		try {
			result = JSON.parse(data.stdout);
		} catch (e) {
			showMsg('Brak możliwości wysłania żądania ICMP');
			return;
		}

		var hostObj = result.find(obj => obj.host === host.ip);
		var status = hostObj ? hostObj.status : undefined;

		showMsg(status == 'success' ? 'Czas odpowiedzi: ' + hostObj.time_ms + ' ms' : 'Żądanie zostało wysłane, ale nie otrzymano odpowiedzi.');
	})
}

function askhostdisconnect(id) {
	var host = clients.find(obj => obj.id == id);

	setValue('dialog_val', host.mac);
	showDialog('Rozłączyć "' + escapeHTML(host.displayname) + '"?', 'Anuluj', 'OK', okhostdisconnect);
}

function okhostdisconnect() {
	hostdisconnect(getValue('dialog_val'));
}

function calculatedistance(frequency, signal) {
	var dist = Math.pow(10.0, (27.55 - (20 * Math.log10(frequency)) + Math.abs(signal)) / 20.0);
	return dist.toFixed(0);
}

function disconnectcmd(mac) {
	var t = [];
	t.push('/usr/bin/easyconfig_statistics.sh')
	t.push('MAC="' + mac + '"');
	t.push('WLANS=$(ubus list hostapd.*)');
	t.push('for WLAN in $WLANS; do');
	t.push(' if ubus call $WLAN get_clients | grep -q "$MAC"; then');
	t.push('  ubus call $WLAN del_client "{\'addr\':\'$MAC\',\'reason\':0,\'deauth\':false,\'ban_time\':0}"');
	t.push('  rm -- "$0"');
	t.push('  exit 0');
	t.push(' fi');
	t.push('done');
	return t;
}

function hostdisconnect(mac) {
	execute(disconnectcmd(mac), showclients);
}

function hostinfo(id) {
	var host = clients.find(obj => obj.id == id);

	var html = '';
	html += createRowForModal('Nazwa', '<span class="click" onclick="closeMsg();hostnameedit(' + host.id + ');">' + (host.username == '' ? '-' : escapeHTML(host.username)) + '</span>');
	html += createRowForModal('MAC', host.mac);
	html += createRowForModal('Producent', getVendor(host.mac) || '-');
	html += createRowForModal('Nazwa rzeczywista', (host.dhcpname == '' ? '-' : host.dhcpname));
	html += createRowForModal('Typ klienta', '<span class="click" onclick="closeMsg();hostnameedit(' + host.id + ');">' + (defClientTypeOf[host.typeof] || host.typeof) + '</span>');
	html += createRowForModal('Typ połączenia', host.type == 1 ? 'przewodowo' : 'bezprzewodowo');
	if (host.active) {
		if (host.type == 1) {
			html += createRowForModal('Port', portLabel(host.port));
		}
		if (host.type == 2) {
			html += createRowForModal('Pasmo', hrband(host.band));
			if (host.capa) {
				switch (host.capa) {
					case 4:
						html += createRowForModal('Standard', 'Wi-Fi 4 (802.11n)');
						break;
					case 5:
						html += createRowForModal('Standard', 'Wi-Fi 5 (802.11ac)');
						break;
					case 6:
						html += createRowForModal('Standard', 'Wi-Fi 6' + (host.band == 6 ? 'E' : '') + ' (802.11ax)');
						break;
					case 7:
						html += createRowForModal('Standard', 'Wi-Fi 7 (802.11be)');
						break;
				}
			}
			var distance = '';
			for (var idx = 0; idx < (config.wlan_current_channels).length; idx++) {
				if (config.wlan_current_channels[idx].phy == host.phy) {
					distance = ' (~' + calculatedistance(config.wlan_current_channels[idx].freq, host.signal) + ' m)';
					break;
				}
			}
			html += createRowForModal('Poziom sygnału', (host.signal + ' dBm' + distance));
			html += createRowForModal('Wysłano', '<span class="click" onclick="showbandwidth(\'' + host.mac + '\',\'' + host.section + '\');">' + bytesToSize(host.tx) + '</span>');
			html += createRowForModal('Pobrano', '<span class="click" onclick="showbandwidth(\'' + host.mac + '\',\'' + host.section + '\');">' + bytesToSize(host.rx) + '</span>');
			html += createRowForModal('Połączony', '<span>' + formatDuration(host.connected, false) + '</span><span class="visible-xs oneline"></span><span> (od ' + getDateTimeSince(host.connected) + ')</span>');
		}
		html += createRowForModal('Adres IP', (host.ip == '' ? '-' : host.ip));
	}
	html += createRowForModal('Pierwszy raz widziany', formatDateTime(host.first_seen));
	if (!host.active) {
		html += createRowForModal('Ostatni raz widziany', formatDateTime(host.last_seen) + '<span class="visible-xs oneline"></span><span>' + ' (' + formatDuration(parseInt((new Date() - new Date((host.last_seen).substring(0,4), (host.last_seen).substring(4,6) - 1, (host.last_seen).substring(6,8), (host.last_seen).substring(8,10), (host.last_seen).substring(10,12), (host.last_seen).substring(12,14)))/1000), false) + ' temu)' + '</span>');
	}
	html += createRowForModal('Sieć', host.network == '' ? '-' : escapeHTML(host.network));
	if (remote_clients && remote_hosts && host.active) {
		// hosts
		var hostKeys = Object.keys(remote_hosts).filter(key =>
			key.split('#')[0] == host.ip && (remote_hosts[key].bssid).substring(0, (remote_hosts[key].bssid).lastIndexOf(':')) === (host.mac).substring(0, (host.mac).lastIndexOf(':'))
		);
		if (hostKeys.length > 0) {
			html += '<hr><center>Obsługiwane sieci bezprzewodowe</center><br>';
			html += createRow3ColForModal('Pasmo', 'Liczba połączonych klientów', 'Nazwa sieci (SSID)');
			for (var hostKey of hostKeys) {
				html += createRow3ColForModal(hrband(freq2band(remote_hosts[hostKey].freq)), remote_hosts[hostKey].n_assoc, escapeHTML(remote_hosts[hostKey].ssid));
			}
			html += '<hr><center>Zdalne klienty</center><br>';
			var html1 = '';
			for (var [mac, aps] of Object.entries(remote_clients)) {
				for (var hostKey of hostKeys) {
					if (aps[hostKey] && aps[hostKey].connected) {
						var name = mac;
						var client = clients.find(obj => obj.active == true && obj.mac == mac);
						if (client) { name = escapeHTML(client.displayname); }
						html1 += createRow4ColForModal(name, hrband(freq2band(remote_hosts[hostKey].freq)), aps[hostKey].signal + ' dBm (~' + calculatedistance(remote_hosts[hostKey].freq, aps[hostKey].signal) + ' m)', escapeHTML(remote_hosts[hostKey].ssid));
					}
				}
			}
			if (html1 != '') {
				html += createRow4ColForModal('Klient', 'Pasmo', 'Poziom sygnału', 'Połączony do sieci (SSID)');
				html += html1;
			} else {
				html += '<center><i>brak połączonych klientów</i></center>';
			}
		}
		// clients
		var obj = remote_clients[host.mac];
		if (obj) {
			for (var key in obj) {
				if (obj[key].connected) {
					html += '<hr>';
					var obj1 = remote_hosts[key];
					var distance = '';
					if (obj1) {
						var res = clients.find(obj => obj.active == true && (obj.mac).substring(0, (obj.mac).lastIndexOf(':')) == (obj1.bssid).substring(0, (obj1.bssid).lastIndexOf(':')) && obj.ip == key.split('#')[0]);
						html += createRowForModal('Zdalny klient', res ? escapeHTML(res.displayname) : '&nbsp;');
						html += createRowForModal('Pasmo', hrband(freq2band(obj1.freq)));
						distance = ' (~' + calculatedistance(obj1.freq, obj[key].signal) + ' m)';
					} else {
						html += createRowForModal('Zdalny klient', '&nbsp;');
					}
					html += createRowForModal('Poziom sygnału', obj[key].signal + ' dBm' + distance);
					if (obj1) { html += createRowForModal('Połączony do sieci (SSID)', escapeHTML(obj1.ssid)); }
					break;
				}
			}
		}
	}
	showMsg(html, false);
}

function hostblock(id) {
	var host = clients.find(obj => obj.id == id);

	setValue('hostblock_mac', host.mac);
	setValue('hostblock_name', escapeHTML(host.displayname));

	var days = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];

	var html = '<table class="table"><tr><td>Dzień / Godzina</td><td>Po</td><td>Wt</td><td>Śr</td><td>Cz</td><td>Pi</td><td>So</td><td>Ni</td></tr>';
	for (var i = 0; i < 24; i++) {
		html += '<tr><td>' + i + '-' + (i + 1) + '</td>';
		for (var j = 0; j < 7; j++) {
			html += '<td id="t' + i + j + '" title="' + days[j] + ', ' + i + ':00 - ' + i + ':59"></td>';
		}
		html += '</tr>';
	}
	html += '</table>';

	setValue('div_hostblock_scheduler', html);
	for (var i = 0; i < 24; i++) {
		for (var j = 0; j < 7; j++) {
			document.getElementById('t' + i + j).addEventListener('click', hostblock_toggle);
		}
	}
	var bc = '#337ab7';
	document.getElementById('hostblock_off').style.backgroundColor = bc;

	if (host.block == 0) { setValue('hostblock_none', true); }
	if (host.block == 1) { setValue('hostblock_permanent', true); }
	if (host.block == 2) {
		setValue('hostblock_temporary', true);
		var code = [64,32,16,8,4,2,1];
		var hours = (host.blockdata).match(/.{1,2}/g);
		if (hours.length == 24) {
			for (var i = 0; i < 24; i++) {
				var t = parseInt(hours[i], 16);
				for (var j = 0; j < 7; j++) {
					if ((t & code[j]) == code[j]) {
						document.getElementById('t' + i + j).style.backgroundColor = bc;
					}
				}
			}
		}
	}

	setDisplay('div_hostblock', true);
}

function cancelhostblock() {
	setDisplay('div_hostblock', false);
}

function okhostblock() {
	cancelhostblock();
	var mac = getValue('hostblock_mac');
	var nmac = mac.replace(/:/g,'');
	var name = getValue('hostblock_name');
	var action;

	if (getValue('hostblock_none')) { action = 0; }
	if (getValue('hostblock_permanent')) { action = 1; }
	if (getValue('hostblock_temporary')) { action = 2; }

	var cmd = [];
	cmd.push('uci -q del firewall.m' + nmac);
	for (var i = 0; i < 24; i++) {
		cmd.push('uci -q del firewall.m' + nmac + '_' + i);
	}
	if (action == 1) {
		cmd.push('uci set firewall.m' + nmac + '=rule');
		cmd.push('uci set firewall.m' + nmac + '.src=lan');
		cmd.push('uci set firewall.m' + nmac + '.dest=wan');
		cmd.push('uci set firewall.m' + nmac + '.src_mac=' + mac);
		cmd.push('uci set firewall.m' + nmac + '.target=REJECT');
		cmd.push('uci set firewall.m' + nmac + '.proto=all');
		cmd.push('uci set firewall.m' + nmac + '.family=any');
		cmd.push('uci set firewall.m' + nmac + '.name="' + name + '"');
	}
	if (action == 2) {
		var bc = document.getElementById('hostblock_off').style.backgroundColor;
		var code = [64,32,16,8,4,2,1];
		var hex = '';
		for (var i = 0; i < 24; i++) {
			var sum = 0;
			for (var j = 0; j < 7; j++) {
				if (document.getElementById('t' + i + j).style.backgroundColor == bc) {
					sum += code[j];
				}
			}
			hex += ('0' + (Number(sum).toString(16))).slice(-2).toUpperCase();
		}
		cmd.push('easyconfig_firewall_helper.sh set ' + mac + ' ' + hex);
	}
	cmd.push('uci commit firewall');
	cmd.push('/etc/init.d/firewall restart');
	cmd.push('sleep 1');

	execute(cmd, showclients);
}

function hostblock_toggle(evt) {
	setValue('hostblock_temporary', true);
	var e = evt.target;
	e.style.backgroundColor = (e.style.backgroundColor == document.getElementById('hostblock_off').style.backgroundColor) ? document.body.style.backgroundColor : '#337ab7';
}

function hostblock_checkall() {
	setValue('hostblock_temporary', true);
	for (var i = 0; i < 24; i++) {
		for (var j = 0; j < 7; j++) {
			document.getElementById('t' + i + j).style.backgroundColor = '#337ab7';
		}
	}
}

function hostblock_uncheckall() {
	for (var i = 0; i < 24; i++) {
		for (var j = 0; j < 7; j++) {
			document.getElementById('t' + i + j).style.backgroundColor = document.body.style.backgroundColor;
		}
	}
}

function hostnameedit(id) {
	var e = removeOptions('hostname_typeof');

	addOption(e, '', 'nieokreślony');
	Object.keys(defClientTypeOf)
		.filter(function (key) {
			return key !== '';
		})
		.sort(function (a, b) {
			return defClientTypeOf[a].localeCompare(defClientTypeOf[b], undefined);
		})
		.forEach(function (key) {
			addOption(e, key, defClientTypeOf[key]);
		});

	var host = clients.find(obj => obj.id == id);

	setValue('hostname_mac', host.mac);
	setValue('hostname_name', host.displayname);
	setValue('hostname_name1', escapeHTML(host.displayname));
	setValue('hostname_typeof', host.typeof);
	setDisplay('div_hostname', true);
	document.getElementById('hostname_name').focus();
}

function cancelhostname() {
	setDisplay('div_hostname', false);
}

function savehostname() {
	cancelhostname();

	var mac = getValue('hostname_mac');
	var nmac = mac.replace(/:/g,'');
	var name = getValue('hostname_name');

	var cmd = [];
	cmd.push('uci -q del easyconfig.m' + nmac);
	cmd.push('uci set easyconfig.m' + nmac + '=mac');
	cmd.push('uci set easyconfig.m' + nmac + '.name="' + escapeShell(name) + '"');
	cmd.push('uci set easyconfig.m' + nmac + '.typeof="' + getValue('hostname_typeof') + '"');
	cmd.push('uci commit easyconfig');

	execute(cmd, showclients);
}

function hostip(id) {
	var host = clients.find(obj => obj.id == id);

	showError('hostip_error', '', '');
	setValue('hostip_mac', host.mac);
	setValue('hostip_name', escapeHTML(host.displayname));
	setValue('hostip_ip', (host.staticdhcp == '' ? host.ip : host.staticdhcp));
	var e = document.getElementById('hostip_ip');
	proofreadText(e, validateIP, 0);
	setValue('hostip_disconnect', false);
	setDisplay('div_hostip_disconnect', host.type == 2)
	setValue('hostip_ipaddr', (host.staticdhcp == '' ? 'brak' : host.staticdhcp));
	setDisplay('div_hostip', true);
	e.focus();
}

function cancelhostip() {
	setDisplay("div_hostip", false);
}

function removehostip() {
	cancelhostip();

	var mac = getValue('hostip_mac');
	var nmac = mac.replace(/:/g,'');

	var cmd = [];
	cmd.push('uci -q del dhcp.m' + nmac);
	cmd.push('uci commit dhcp');
	cmd.push('/etc/init.d/dnsmasq restart');

	if (config.services.nftqos) {
		cmd.push('uci -q del nft-qos.m' + nmac + 'up.ipaddr');
		cmd.push('uci -q del nft-qos.m' + nmac + 'down.ipaddr');
		cmd.push('uci commit nft-qos');
		cmd.push('/etc/init.d/nft-qos restart');
	}

	execute(cmd, showclients);
}

function savehostip() {
	showError('hostip_error', '', '');

	var ip = getValue('hostip_ip');
	if (validateIP(ip) != 0) {
		showError('hostip_error', 'hostip_ip', 'Błąd w polu ' + getLabelText('hostip_ip'));
		return;
	}
	cleanError('hostip_ip');
	if (checkIpInLanSubnet(config.lan_ipaddr, config.lan_netmask, ip) != 1) {
		proofreadText(document.getElementById('hostip_ip'), function(text){ return 0; }, 1);
		showError('hostip_error', 'hostip_ip', 'Błąd w polu ' + getLabelText('hostip_ip') + '<br><br>Adres IP jest spoza zakresu adresacji sieci');
		return;
	}

	cancelhostip();

	var mac = getValue('hostip_mac');
	var nmac = mac.replace(/:/g,'');

	var cmd = [];
	cmd.push('uci set dhcp.m' + nmac + '=host');
	cmd.push('uci set dhcp.m' + nmac + '.mac=' + mac);
	cmd.push('uci set dhcp.m' + nmac + '.ip=' + ip);
	cmd.push('uci commit dhcp');
	cmd.push('/etc/init.d/dnsmasq restart');

	if (config.services.nftqos) {
		cmd.push('uci -q set nft-qos.m' + nmac + 'up.ipaddr=' + ip);
		cmd.push('uci -q set nft-qos.m' + nmac + 'down.ipaddr=' + ip);
		cmd.push('uci commit nft-qos');
		cmd.push('/etc/init.d/nft-qos restart');
	}

	if (getValue('hostip_disconnect')) {
		cmd.push(...disconnectcmd(mac));
	}

	execute(cmd, showclients);
}

function hostqos(id) {
	var host = clients.find(obj => obj.id == id);

	setValue('hostqos_mac', host.mac);
	setValue('hostqos_name', escapeHTML(host.displayname));
	setValue('hostqos_ip', host.ip ? host.ip : host.staticdhcp);

	// KB/s to Mb/s
	setValue('hostqos_upload', parseInt(host.qos.bwup * 8 / 1024));
	setValue('hostqos_download', parseInt(host.qos.bwdown * 8 / 1024));

	setDisplay('div_hostqos_flowoffloading', config.services.flowoffloading);
	setDisplay('div_hostqos_ip', !host.ip && !host.staticdhcp);

	setDisplay('div_hostqos', true);
	document.getElementById('hostqos_upload').focus();
}

function removehostqos() {
	setDisplay('div_hostqos', false);

	var cmd = [];

	var mac = getValue('hostqos_mac');
	var nmac = mac.replace(/:/g,'');
	cmd.push('uci -q del nft-qos.m' + nmac + 'up');
	cmd.push('uci -q del nft-qos.m' + nmac + 'down');
	cmd.push('uci commit nft-qos');
	cmd.push('/etc/init.d/nft-qos restart');

	execute(cmd, showclients);
}

function savehostqos() {
	setDisplay('div_hostqos', false);

	var cmd = [];

	var bwup = getValue('hostqos_upload');
	if (validateNumericRange(bwup, 0, 999) != 0) {
		showMsg('Błąd w polu ' + getLabelText('hostqos_upload'), true);
		return;
	}

	var bwdown = getValue('hostqos_download');
	if (validateNumericRange(bwdown, 0, 999) != 0) {
		showMsg('Błąd w polu ' + getLabelText('hostqos_download'), true);
		return;
	}

	var mac = getValue('hostqos_mac');
	var nmac = mac.replace(/:/g,'');
	var ip = getValue('hostqos_ip');

	if (bwup == 0) {
		cmd.push('uci -q del nft-qos.m' + nmac + 'up');
	} else {
		cmd.push('uci set nft-qos.m' + nmac + 'up=upload');
		cmd.push('uci set nft-qos.m' + nmac + 'up.unit=kbytes');
		cmd.push('uci set nft-qos.m' + nmac + 'up.ipaddr=' + ip);
		// Mb/s to KB/s
		cmd.push('uci set nft-qos.m' + nmac + 'up.rate=' + parseInt(bwup * 1024 / 8));
	}

	if (bwdown == 0) {
		cmd.push('uci -q del nft-qos.m' + nmac + 'down');
	} else {
		cmd.push('uci set nft-qos.m' + nmac + 'down=download');
		cmd.push('uci set nft-qos.m' + nmac + 'down.unit=kbytes');
		cmd.push('uci set nft-qos.m' + nmac + 'down.ipaddr=' + ip);
		// Mb/s to KB/s
		cmd.push('uci set nft-qos.m' + nmac + 'down.rate=' + parseInt(bwdown * 1024 / 8));
	}

	cmd.push('uci set nft-qos.default.limit_enable=1');
	cmd.push('uci set nft-qos.default.limit_type=static');
	cmd.push('uci commit nft-qos');
	cmd.push('/etc/init.d/nft-qos restart');

	if (bwup > 0 || bwdown > 0) {
		cmd.push('uci set dhcp.m' + nmac + '=host');
		cmd.push('uci set dhcp.m' + nmac + '.mac=' + mac);
		cmd.push('uci set dhcp.m' + nmac + '.ip=' + ip);
		cmd.push('uci commit dhcp');
		cmd.push('/etc/init.d/dnsmasq restart');
	}

	execute(cmd, showclients);
}

function cancelhostqos() {
	setDisplay('div_hostqos', false);
}

function hoststatistics(id, type, limit) {
	var host = clients.find(obj => obj.id == id);

	hoststatisticsmodal(host.mac, 'Statystyka transferu dla "' + escapeHTML(host.displayname) + '"', type, limit);
}

function hoststatisticsmodal(mac, title, type, limit) {
	ubus_call('easyconfig', 'clientstatistics', { 'mac': mac }, function(data) {
		var html = title + '<hr>';
		if ((data.statistics).length == 0) {
			html += 'Brak danych';
		} else {
			switch (type) {
				case 'd':
					html += createRow4ColForModal('Dzień', 'Wysłano', 'Pobrano', 'Łącznie');
					var days = [];
					switch (limit) {
						case 30:
							days = new Array(formatDate(new Date));
							days = days.concat(lastDays(29));
							break;
						case 1:
							days = new Array(formatDate(new Date));
							break;
						case -1:
							days = lastDays(1);
							break;
						case -7:
							days = lastDays(7);
							break;
						case -30:
							days = lastDays(30);
							break;
					}
					for (var idx = (data.statistics).length - 1; idx >= 0; idx--) {
						if (days.indexOf((data.statistics[idx]).date) == -1) {
							(data.statistics).splice(idx, 1);
						}
					}
					break;
				case 'm':
					html += createRow4ColForModal('Miesiąc', 'Wysłano', 'Pobrano', 'Łącznie');
					for (var idx = 0, n = (data.statistics).length; idx < n; idx++) {
						(data.statistics)[idx].date = ((data.statistics)[idx].date).substring(0,6);
					}
					break;
				case 'y':
					html += createRow4ColForModal('Rok', 'Wysłano', 'Pobrano', 'Łącznie');
					for (var idx = 0, n = (data.statistics).length; idx < n; idx++) {
						(data.statistics)[idx].date = ((data.statistics)[idx].date).substring(0,4);
					}
					break;
			}
			var traffic = [];
			var sorted = sortJSON(data.statistics, 'date', 'desc');
			if (sorted.length > 0) {
				var date = sorted[0].date;
				var total_tx = sorted[0].tx;
				var total_rx = sorted[0].rx;
				for (var idx = 1; idx < sorted.length; idx++) {
					if (sorted[idx].date == date) {
						total_tx += sorted[idx].tx;
						total_rx += sorted[idx].rx;
					} else {
						traffic.push({'date':date,'tx':total_tx,'rx':total_rx});
						date = sorted[idx].date;
						total_tx = sorted[idx].tx;
						total_rx = sorted[idx].rx;
					}
				}
				traffic.push({'date':date,'tx':total_tx,'rx':total_rx});
			}
			var n = traffic.length;
			var total_total = 0;
			total_tx = 0;
			total_rx = 0;
			for (var idx = 0; idx < n; idx++) {
				html += createRow4ColForModal(formatDateTime(traffic[idx].date), bytesToSize(traffic[idx].tx), bytesToSize(traffic[idx].rx), bytesToSize(traffic[idx].tx + traffic[idx].rx));
				total_tx += traffic[idx].tx;
				total_rx += traffic[idx].rx;
				total_total += traffic[idx].tx + traffic[idx].rx;
			}
			if (n > 1) {
				html += '<p></p>' + createRow4ColForModal('Łącznie', bytesToSize(total_tx), bytesToSize(total_rx), bytesToSize(total_total));
			}
			if (n == 0) {
				html = title + '<hr>Brak danych';
			}
		}
		showMsg(html);
	});
}

function hostremovedata(id) {
	var host = clients.find(obj => obj.id == id);

	setValue('dialog_val', (host.mac).replace(/:/g, '_'));
	showDialog('Usunąć dane dla "' + escapeHTML(host.displayname) + '"?', 'Anuluj', 'Usuń', okremovetraffic);
}

function hostlogs(id) {
	var host = clients.find(obj => obj.id == id);

	setValue('clientslogs_mac', host.mac);
	btn_pages('clientslogs');
}

function hostqueries(id) {
	var host = clients.find(obj => obj.id == id);

	setValue('queries_host', host.displayname);
	btn_pages('queries');
}

/*****************************************************************************/

var queries;
var queries_hosts = [];

function showqueries() {
	ubus_call('easyconfig', 'queries', {}, function(data) {
		queries = data.result;

		var lookup = {};
		var hosts = [];
		for (var idx = 0; idx < queries.length; idx++) {
			if (!(queries[idx].host in lookup)) {
				lookup[queries[idx].host] = 1;
				hosts.push({'host': queries[idx].host});
			}
		}
		queries_hosts = sortJSON(hosts, 'host', 'asc');

		queriescallback('id', 'desc');
	});
}

function queriescallback(sortby, order) {
	var selected = 'all';
	var e = document.getElementById('queries_hosts');
	if (e != null) {
		selected = atob(e.options[e.selectedIndex].value);
	}
	var tmp = getValue('queries_host');
	if (tmp != '') { selected = tmp; }
	setValue('queries_host', '');

	var filtered = [];
	if (selected == 'all') {
		filtered = queries;
	} else {
		for (var idx = 0; idx < queries.length ; idx++) {
			if (queries[idx].host == selected) {
				filtered.push(queries[idx]);
			}
		}
	}

	var html = '';
	if (filtered.length > 0) {

		html += '<div class="row"><div class="col-xs-6 text-right">Liczba zapytań</div><div class="col-xs-6"><p>' + filtered.length + '</p></div></div>';
		var cnt = 0;
		for (var idx = 0; idx < filtered.length; idx++) {
			if (filtered[idx].nxdomain) {
				cnt ++;
			}
		}
		html += '<div class="row"><div class="col-xs-6 text-right">Liczba zapytań o niedostępne domeny</div><div class="col-xs-6"><p>' + cnt + '<span class="visible-xs oneline"></span> (' + parseInt(cnt * 100 / filtered.length) + '%)</p></div></div>';
		html += '<hr>';

		html += '<div class="form-group row" id="div_queries_hosts">';
		html += '<div class="col-xs-offset-6 col-xs-6 col-sm-offset-4 col-sm-4"><select id="queries_hosts" class="form-control" onchange="queriescallback(\'id\', \'desc\');">';
		html += '<option value="' + btoa('all') + '">Wszyscy</option>';
		for (var idx = 0; idx < queries_hosts.length; idx++) {
			html += '<option value="' + btoa(queries_hosts[idx].host) + '">' + escapeHTML(queries_hosts[idx].host) + '</option>';
		}
		html += '</select></div></div>';

		html += '<div class="row">';
		html += '<div class="col-xs-6 col-sm-4"><span id="queries_sortby_time" class="select-option" onclick="queriescallback(\'time\');">Czas</span></div>';
		html += '<div class="col-xs-6 col-sm-4"><span id="queries_sortby_host" class="select-option" onclick="queriescallback(\'host\');">Klient</span></div>';
		html += '<div class="col-xs-12 col-sm-4"><span id="queries_sortby_query" class="select-option" onclick="queriescallback(\'query\');">Zapytanie</span></div>';
		html += '</div><hr>';

		var sorted = sortJSON(filtered, sortby, (order ? order : 'asc'));
		for (var idx = 0; idx < sorted.length; idx++) {
			html += '<div class="row space">';
			html += '<div class="col-xs-6 col-sm-4">' + formatDateTime(sorted[idx].time) + '</div>';
			html += '<div class="col-xs-6 col-sm-4">' + escapeHTML(sorted[idx].host) + '</div>';
			if (sorted[idx].nxdomain) {
				html += '<div class="col-xs-12 col-sm-4 text-muted" title="brak domeny">' + sorted[idx].query + '</div>';
			} else {
				html += '<div class="col-xs-12 col-sm-4"><span class="click" onclick="queriesmenu(\'' + sorted[idx].query + '\');">' + sorted[idx].query + '</span></div>';
			}
			html += '</div>';
		}
	} else {
		html += '<div class="alert alert-warning">Brak zapytań DNS</div>';
	}
	setValue('div_queries_content', html);

	if (filtered.length > 0) {
		var all = ['time', 'query', 'host'];
		for (var idx = 0; idx < all.length; idx++) {
			toggleClass('queries_sortby_' + all[idx], 'select-option-active', sortby == all[idx]);
		}
		setValue('queries_hosts', btoa(selected));
	}
}

function queriesmenu(domain) {
	var html = domain + '<hr>';
	html += '<p><span class="click" onclick="closeMsg();gotoadblock(\'' + domain + '\');">przenieś do blokady domen</span></p>';
	showMsg(html);
}

function gotoadblock(domain) {
	setValue('adblock_domain', domain);
	btn_pages('adblock');
	document.getElementById('adblock_domain').focus();
}

/*****************************************************************************/

function lastDays(cnt,d) {
	var d = +(d || new Date());
	var days = [];
	var i=cnt;
	while (i--) {
		days.push(formatDate(new Date(d-=8.64e7)));
	}
	return days;
}

function currentPeriod(start) {
	var d = new Date();
	var days = [];
	var i = 31;
	d.setDate(d.getDate() + 1);
	while (i--) {
		var nd = new Date(d -= 8.64e7);
		days.push(formatDate(nd));
		if (nd.getDate() == start) {
			return days;
		}
	}
	return days;
}

function lastPeriod(start) {
	var d = new Date();
	var days = [];
	var i = 62;
	var t = 0;
	d.setDate(d.getDate() + 1);
	while (i--) {
		var nd = new Date(d -= 8.64e7);
		if (nd.getDate() == start) {
			if (t == 1) {
				days.push(formatDate(nd));
				t = 0;
			} else {
				t = 1;
			}
			continue;
		}
		if (t == 1) {
			days.push(formatDate(nd));
		}
	}
	return days;
}

function getPreviousPeriodDates(startDateStr, periodDays) {
	var year = parseInt(startDateStr.substring(0, 4), 10);
	var month = parseInt(startDateStr.substring(4, 6), 10) - 1;
	var day = parseInt(startDateStr.substring(6, 8), 10);
	var startDate = new Date(year, month, day);
	startDate.setHours(0, 0, 0, 0);

	var today = new Date();
	today.setHours(0, 0, 0, 0);

	var diffTime = today.getTime() - startDate.getTime();
	var totalDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

	var remainder = totalDays % periodDays;
	var currentPeriodStart = new Date(today);
	currentPeriodStart.setDate(currentPeriodStart.getDate() - remainder);

	var previousPeriodStart = new Date(currentPeriodStart);
	previousPeriodStart.setDate(previousPeriodStart.getDate() - periodDays);

	var previousPeriodEnd = new Date(currentPeriodStart);
	previousPeriodEnd.setDate(previousPeriodEnd.getDate() - 1);

	var datesArray = [];
	var currentDate = new Date(previousPeriodStart);

	while (currentDate <= previousPeriodEnd) {
		datesArray.push('' + currentDate.getFullYear() + lz(currentDate.getMonth() + 1) + lz(currentDate.getDate()));
		currentDate.setDate(currentDate.getDate() + 1);
	}

	return datesArray;
}

function getCurrentPeriodDates(startDateStr, periodDays) {
	var year = parseInt(startDateStr.substring(0, 4), 10);
	var month = parseInt(startDateStr.substring(4, 6), 10) - 1;
	var day = parseInt(startDateStr.substring(6, 8), 10);
	var startDate = new Date(year, month, day);
	startDate.setHours(0, 0, 0, 0);

	var today = new Date();
	today.setHours(0, 0, 0, 0);

	var diffTime = today.getTime() - startDate.getTime();
	var totalDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));

	var remainder = totalDays % periodDays;
	var periodStart = new Date(today);
	periodStart.setDate(periodStart.getDate() - remainder);

	var datesArray = [];
	var currentDate = new Date(periodStart);

	while (currentDate <= today) {
		datesArray.push('' + currentDate.getFullYear() + lz(currentDate.getMonth() + 1) + lz(currentDate.getDate()));
		currentDate.setDate(currentDate.getDate() + 1);
	}

	return datesArray;
}

function formatDate(d) {
	return '' + d.getFullYear() + lz(d.getMonth() + 1) + lz(d.getDate());
}

function formatDateWithoutDay(d) {
	return '' + d.getFullYear() + lz(d.getMonth() + 1);
}

function showtraffic() {
	ubus_call('easyconfig', 'traffic', {}, function(data) {
		setValue('traffic_cycle_type', data.traffic_cycle_type);
		setValue('traffic_cyclem', data.traffic_cyclem);
		if (data.traffic_cyclep.length == 8) {
			setValue('traffic_cyclepy', data.traffic_cyclep.slice(0, 4));
			setValue('traffic_cyclepm', data.traffic_cyclep.slice(4, 6));
			setValue('traffic_cyclepd', data.traffic_cyclep.slice(6, 8));
		} else {
			setValue('traffic_cyclepy', '2025');
			setValue('traffic_cyclepm', '01');
			setValue('traffic_cyclepd', '01');
		}
		setValue('traffic_cyclepcnt', data.traffic_cyclepcnt);
		setValue('traffic_warning_enabled', (data.traffic_warning_enabled == '1'));
		setValue('traffic_warning_value', data.traffic_warning_value);
		setValue('traffic_warning_unit', data.traffic_warning_unit);
		traficcycle(data.traffic_cycle_type);

		var traffic_warning_limit = -1;
		if (data.traffic_warning_enabled == '1') {
			traffic_warning_limit = data.traffic_warning_value;
			if (data.traffic_warning_unit == 'm') { traffic_warning_limit *= 1024*1024; }
			if (data.traffic_warning_unit == 'g') { traffic_warning_limit *= 1024*1024*1024; }
			if (data.traffic_warning_unit == 't') { traffic_warning_limit *= 1024*1024*1024*1024; }
		}

		ubus_call('easyconfig', 'clientstatistics', { 'mac': 'wan' }, function(data1) {
			var today = new Array(formatDate(new Date));
			var yesterday = lastDays(1);
			var last7d = lastDays(7);
			var last30d = lastDays(30);
			var current_periodm = currentPeriod(data.traffic_cyclem);
			var last_periodm = lastPeriod(data.traffic_cyclem);

			var now = new Date();
			var day = now.getDate();
			var month = now.getMonth();
			var year = now.getFullYear();
			now = new Date(year, month, day);
			if (day <= data.traffic_cyclem) {
				var newdate = new Date(year, month, data.traffic_cyclem);
			} else {
				var newdate = month == 11 ? new Date(year + 1, 0, data.traffic_cyclem) : new Date(year, month + 1, data.traffic_cyclem);
			}
			var timediff = Math.abs(newdate.getTime() - now.getTime());
			var diffdaysm = Math.ceil(timediff / (1000 * 3600 * 24));
			setValue('traffic_currentperiodm_daysleft', diffdaysm);

			var current_periodp = getCurrentPeriodDates(data.traffic_cyclep, data.traffic_cyclepcnt);
			var last_periodp = getPreviousPeriodDates(data.traffic_cyclep, data.traffic_cyclepcnt);

			var diffdaysp = parseInt(data.traffic_cyclepcnt) - current_periodp.length + 1;
			setValue('traffic_currentperiodp_daysleft', diffdaysp);

			var traffic_today = 0;
			var traffic_yesterday = 0;
			var traffic_last7d = 0;
			var traffic_last30d = 0;
			var traffic_total = 0;
			var traffic_currentperiodm = 0;
			var traffic_lastperiodm = 0;
			var traffic_currentperiodp = 0;
			var traffic_lastperiodp = 0;
			var total_since = '';

			var traffic = [];
			if ((data1.statistics).length > 0) {
				traffic = data1.statistics;
			}
			for (var idx = 0, n = traffic.length; idx < n; idx++) {
				var t_date = traffic[idx].date;
				var t_value = (parseInt(traffic[idx].rx) || 0) + (parseInt(traffic[idx].tx) || 0);
				if (total_since == '') { total_since = t_date; }

				if (t_date == today[0]) {
					traffic_today += parseInt(t_value);
				}

				if (t_date == yesterday[0]) {
					traffic_yesterday += parseInt(t_value);
				}

				if (last7d.includes(t_date)) {
					traffic_last7d += parseInt(t_value);
				}

				if (last30d.includes(t_date)) {
					traffic_last30d += parseInt(t_value);
				}

				if (current_periodm.includes(t_date)) {
					traffic_currentperiodm += parseInt(t_value);
				}

				if (last_periodm.includes(t_date)) {
					traffic_lastperiodm += parseInt(t_value);
				}

				if (current_periodp.includes(t_date)) {
					traffic_currentperiodp += parseInt(t_value);
				}

				if (last_periodp.includes(t_date)) {
					traffic_lastperiodp += parseInt(t_value);
				}

				traffic_total += parseInt(t_value);
				if (total_since > t_date) {total_since = t_date;}
			}

			var e1 = document.getElementById('traffic_today');
			e1.style.color = null;
			var e2 = document.getElementById('traffic_currentperiodm');
			e2.style.color = null;
			var e3 = document.getElementById('traffic_currentperiodp');
			e3.style.color = null;
			setDisplay('div_traffic_today_progress', false);
			setDisplay('div_traffic_currentperiodm_progress', false);
			setDisplay('div_traffic_currentperiodp_progress', false);
			var color = 'var(--ec-link)';

			if (traffic_warning_limit > -1) {
				if (data.traffic_cycle_type == 'd') {
					if (traffic_today >= traffic_warning_limit) { color = 'var(--ec-danger)'; }

					var percent = Math.round((traffic_today * 100) / traffic_warning_limit);
					setValue('traffic_today_progress', ' (' + percent + '% z ' + bytesToSize(traffic_warning_limit) + ')');
					if (percent > 100) { percent = 100; }
					document.getElementById('div_traffic_today_progress1').style.width = percent + '%';
					setDisplay('div_traffic_today_progress', true);
					setValue('traffic_currentperiodm_progress', '');
					setValue('traffic_currentperiodp_progress', '');
				}
				if (data.traffic_cycle_type == 'm' || data.traffic_cycle_type == 'p') {
					if (traffic_currentperiodm >= traffic_warning_limit) { e2.style.color = "var(--ec-danger)"; }

					var percent = Math.round((traffic_currentperiodm * 100) / traffic_warning_limit);
					setValue('traffic_currentperiodm_progress', ' (' + percent + '% z ' + bytesToSize(traffic_warning_limit) + ')');
					if (percent > 100) { percent = 100; }
					document.getElementById('div_traffic_currentperiodm_progress1').style.width = percent + '%';
					setDisplay('div_traffic_currentperiodm_progress', true);

					if (traffic_currentperiodp >= traffic_warning_limit) { e3.style.color = "var(--ec-danger)"; }

					var percent = Math.round((traffic_currentperiodp * 100) / traffic_warning_limit);
					setValue('traffic_currentperiodp_progress', ' (' + percent + '% z ' + bytesToSize(traffic_warning_limit) + ')');
					if (percent > 100) { percent = 100; }
					document.getElementById('div_traffic_currentperiodp_progress1').style.width = percent + '%';
					setDisplay('div_traffic_currentperiodp_progress', true);

					setValue('traffic_today_progress', '');
				}
			} else {
				setValue('traffic_today_progress', '');
				setValue('traffic_currentperiodm_progress', '');
				setValue('traffic_currentperiodp_progress', '');
			}

			if (traffic_today == 0) {
				setValue('traffic_today', 0);
			} else {
				setValue('traffic_today', '<span class="click" style="color:' + color + '" onclick="hoststatisticsmodal(\'wan\',\'Dziś\',\'d\',1);">' + bytesToSize(traffic_today) + '</span>');
			}
			color = 'var(--ec-link)';
			if (traffic_yesterday == 0) {
				setValue('traffic_yesterday', 0);
			} else {
				setValue('traffic_yesterday', '<span class="click" style="color:' + color + '" onclick="hoststatisticsmodal(\'wan\',\'Wczoraj\',\'d\',-1);">' + bytesToSize(traffic_yesterday) + '</span>');
			}
			if (traffic_last7d == 0) {
				setValue('traffic_last7d', 0);
			} else {
				setValue('traffic_last7d', '<span class="click" style="color:' + color + '" onclick="hoststatisticsmodal(\'wan\',\'Ostatnie 7 dni\',\'d\',-7);">' + bytesToSize(traffic_last7d) + '</span>');
			}
			if (traffic_last30d == 0) {
				setValue('traffic_last30d', 0);
			} else {
				setValue('traffic_last30d', '<span class="click" style="color:' + color + '" onclick="hoststatisticsmodal(\'wan\',\'Ostatnie 30 dni\',\'d\',-30);">' + bytesToSize(traffic_last30d) + '</span>');
			}
			if (traffic_total == 0) {
				setValue('traffic_total', 0);
			} else {
				setValue('traffic_total', '<span class="click" style="color:' + color + '" onclick="hoststatisticsmodal(\'wan\',\'Łącznie\',\'m\',0);">' + bytesToSize(traffic_total) + '</span>');
			}
			if (total_since) {
				setValue('traffic_total_since', ' (od ' + formatDateTime(total_since) + ')');
			} else {
				setValue('traffic_total_since', '');
			}

			setValue('traffic_currentperiodm', bytesToSize(traffic_currentperiodm));
			if (current_periodm.length > 0) {
				setValue('traffic_currentperiodm_projected', bytesToSize((traffic_currentperiodm / current_periodm.length) * (current_periodm.length + diffdaysm - 1)));
			} else {
				setValue('traffic_currentperiodm_projected', 0);
			}
			setValue('traffic_lastperiodm', bytesToSize(traffic_lastperiodm));

			setValue('traffic_currentperiodp', bytesToSize(traffic_currentperiodp));
			if (current_periodp.length > 0) {
				setValue('traffic_currentperiodp_projected', bytesToSize((traffic_currentperiodp / current_periodp.length) * (current_periodp.length + diffdaysp - 1)));
			} else {
				setValue('traffic_currentperiodp_projected', 0);
			}
			setValue('traffic_lastperiodp', bytesToSize(traffic_lastperiodp));
		});
	});
}

function savetraffic() {
	if (validateNumericRange(getValue('traffic_warning_value'), 1, 999999) > 1) {
		showMsg('Błąd w polu ' + getLabelText('traffic_warning_value'), true);
		return;
	}

	if (getValue('traffic_cycle_type') == 'p') {
		if (validateNumericRange(getValue('traffic_cyclepcnt'), 1, 999999) > 1) {
			showMsg('Błąd w polu ' + getLabelText('traffic_cyclepcnt'), true);
			return;
		}
		var year = parseInt(getValue('traffic_cyclepy'));
		var month = parseInt(getValue('traffic_cyclepm')) - 1;
		var day = parseInt(getValue('traffic_cyclepd'));
		var date = new Date(year, month, day);
		if (!(date.getFullYear() === year && date.getMonth() === month && date.getDate() === day)) {
			showMsg('Błąd w polu ' + getLabelText('traffic_cyclepy') + '<br><br>Taka data nie istnieje', true);
			return;
		} else {
			var todayEnd = new Date();
			todayEnd.setHours(23, 59, 59, 999);
			if (date.getTime() > todayEnd.getTime()) {
				showMsg('Błąd w polu ' + getLabelText('traffic_cyclepy') + '<br><br>Data nie może być późniejsza', true);
				return;
			}
		}
	}

	var cmd = [];
	cmd.push('uci set easyconfig.traffic=service');
	cmd.push('uci set easyconfig.traffic.cycle_type=' + getValue('traffic_cycle_type'));
	cmd.push('uci set easyconfig.traffic.cyclem=' + getValue('traffic_cyclem'));
	cmd.push('uci set easyconfig.traffic.cyclep=' + getValue('traffic_cyclepy') + '' + getValue('traffic_cyclepm') + '' + getValue('traffic_cyclepd'));
	cmd.push('uci set easyconfig.traffic.cyclepcnt=' + getValue('traffic_cyclepcnt'));
	cmd.push('uci set easyconfig.traffic.warning_enabled=' + (getValue('traffic_warning_enabled') ? '1' : '0'));
	cmd.push('uci set easyconfig.traffic.warning_value=' + getValue('traffic_warning_value'));
	cmd.push('uci set easyconfig.traffic.warning_unit=' + getValue('traffic_warning_unit'));
	cmd.push('uci commit easyconfig');

	execute(cmd, showtraffic);
}

function removetraffic() {
	setValue('dialog_val', 'wan');
	showDialog('Usunąć dane o transferze?', 'Anuluj', 'Usuń', okremovetraffic);
}

function okremovetraffic() {
	var cmd = [];
	var mac = getValue('dialog_val');

	cmd.push('DB=/tmp/easyconfig_statistics.json');
	cmd.push('SDB=/usr/lib/easyconfig/easyconfig_statistics.json.gz');
	cmd.push('. /usr/share/libubox/jshn.sh');
	cmd.push('if [ -e "$DB" ]; then');
	cmd.push('lock "/var/lock/easyconfig_statistics.lock"');
	cmd.push('if [ -e "/usr/bin/easyconfig_statistics.uc" ]; then');
	cmd.push('/usr/bin/easyconfig_statistics.uc "' + mac + '" "delete" 0 0 0 "" 0');
	cmd.push('else');
	cmd.push('json_init');
	cmd.push('json_load_file "$DB"');
	cmd.push('export K_J_V=$(echo "${K_J_V}" | sed \'s/ ' + mac + '//g\')');
	cmd.push('json_close_object');
	cmd.push('json_dump > "$DB"');
	cmd.push('fi');
	cmd.push('touch -d "2000-01-01 00:00:00" "$SDB"');
	cmd.push('lock -u "/var/lock/easyconfig_statistics.lock"');
	cmd.push('/usr/bin/easyconfig_statistics.sh');
	cmd.push('fi');

	execute(cmd, (mac == 'wan') ? showtraffic : showclients);
}

function traficcycle(type) {
	switch (type) {
		case 'd':
			setDisplay('div_traffic_periodm', false);
			setDisplay('div_traffic_periodp', false);
			setDisplay('div_traffic_cyclem', false);
			setDisplay('div_traffic_cyclep', false);
			setDisplay('div_traffic_warning', true);
			break;
		case 'm':
			setDisplay('div_traffic_periodm', true);
			setDisplay('div_traffic_periodp', false);
			setDisplay('div_traffic_cyclem', true);
			setDisplay('div_traffic_cyclep', false);
			setDisplay('div_traffic_warning', true);
			break;
		case 'p':
			setDisplay('div_traffic_periodm', false);
			setDisplay('div_traffic_periodp', true);
			setDisplay('div_traffic_cyclem', false);
			setDisplay('div_traffic_cyclep', true);
			setDisplay('div_traffic_warning', true);
			break;
		default:
			setDisplay('div_traffic_periodm', false);
			setDisplay('div_traffic_periodp', false);
			setDisplay('div_traffic_cyclem', false);
			setDisplay('div_traffic_cyclep', false);
			setDisplay('div_traffic_warning', false);
	}
}

/*****************************************************************************/

function smsCharsCounting(text) {
	for (var i = 0; i < text.length;) {
		var cp = text.codePointAt(i);

		if (cp > 0x7f) {
			if (cp > 0xffff)
				return -1;

			var count = 0;
			for (var c of text)
				count++;

			return count <= 70 ? 1 : Math.ceil(count / 67);
		}

		i += cp > 0xffff ? 2 : 1;
	}

	var septets = 0;

	for (var c of text) {
		if ("^{}\\[~]|€".includes(c))
			septets += 2;
		else
			septets++;
	}

	if (septets <= 160)
		return 1;

	return Math.ceil(septets / 153);
}

function checkingNumberOfSMS(text) {
	var cnt = 0;
	if (text) {
		cnt = smsCharsCounting(text);
	}
	setValue('sms_msgcnt', cnt <= 0 ? 0 : cnt );
}

function sendussd() {
	if (checkField('ussd_code', validateussd)) { return; }
	var ussd = getValue('ussd_code');

	ubus_call('easyconfig', 'ussd', { 'code': ussd }, function(data) {
		if (data.response == '') {
			showMsg('Brak odpowiedzi z modemu');
		} else {
			showMsg((data.result).replace(/(\r\n|\r|\n)/g, '<br>'));
		}
	});
}

function sendsms() {
	if (checkField('sms_number', validateNumeric)) { return; }
	var tnumber = getValue('sms_number').replace(/[^0-9]/g, '');
	var msg = getValue('sms_msg');
	if (msg.length == 0) {
		showMsg('Błąd w polu ' + getLabelText('sms_msg'), true);
		return;
	}

	ubus_call('easyconfig', 'sms', { 'action': 'send', 'arg1': tnumber, 'arg2': msg }, function(data) {
		if ((data.response).match(/sent successfully/) == null) {
			showMsg('Wystąpił problem z wysłaniem wiadomości');
		} else {
			showMsg('Wysłano wiadomość');
		}
	});
}

function readsms() {
	ubus_call('easyconfig', 'sms', { 'action': 'read', 'arg1': '', 'arg2': '' }, function(data) {
		var html = '';
		var arr = data.msg;

		var disabled = [];
		for (var idx = 0, n = arr.length; idx < n; idx++) {
			arr[idx].joined = [];
			arr[idx].joined.push(arr[idx].index);
			if (data.join && arr[idx].part && 'reference' in arr[idx]) {
				if (arr[idx].part == 1) {
					for (var part = 2; part <= arr[idx].total; part++) {
						var obj = arr.find(o => o.part == part && o.reference == arr[idx].reference);
						if (obj) {
							arr[idx].content += obj.content;
							arr[idx].joined.push(obj.index);
							disabled.push(obj.index);
						} else {
							arr[idx].content += ' (...) ';
						}
					}
				}
			}
		}

		if (arr.length > 0) {
			var sorted = sortJSON(arr, 'timestamp', 'asc');
			for (var idx = 0, n = sorted.length; idx < n; idx++) {
				var found = disabled.find((e) => e == arr[idx].index);
				if (!found) {
					html += '<hr><div class="row">';
					html += '<div class="col-xs-10">Od: ' + sorted[idx].sender + ', odebrano: ' + formatDateTime(sorted[idx].timestamp);
					if (sorted[idx].part) {
						if (data.join) {
							html += ' (' + sorted[idx].joined.length + ' z ' + sorted[idx].total + ')';
						} else {
							html += ' (' + sorted[idx].part + '/' + sorted[idx].total + ')';
						}
					}
					html += '</div>';
					html += '<div class="col-xs-2 text-right"><span class="click" title="usuń" onclick="removesms(\'' + (sorted[idx].joined).join(' ') + '\',\'' + sorted[idx].sender + '\',\'' + sorted[idx].timestamp + '\');"><i data-feather="trash-2"></i></span></div>';
					html += '<div class="col-xs-12">' + (sorted[idx].content).replace(/\n/g,"<br>") + '</div>';
					html += '</div>';
				}
			}
			html += '<hr><p>Liczba wiadomości: ' + arr.length + '</p>';
		} else {
			html += '<br><div class="alert alert-warning">Brak wiadomości</div>';
		}
		setValue('div_sms_content', html);
		showIcon();
	});
}

function removesms(ids, sender, timestamp) {
	setValue('dialog_val', ids);
	showDialog('Usunąć wiadomość od "' + sender + '" otrzymaną ' + formatDateTime(timestamp) + '?', 'Anuluj', 'Usuń', okremovesms);
}

function okremovesms() {
	var ids = getValue('dialog_val');

	ubus_call('easyconfig', 'sms', { 'action': 'delete', 'arg1': ids, 'arg2': '' }, function(data) {
		if ((data.response).match(/Deleted message/) == null) {
			showMsg('Wystąpił problem z usunięciem wiadomości');
		} else {
			readsms();
		}
	});
}

function readussdshortcuts() {
	ubus_call('easyconfig', 'ussdshortcuts', {}, function(data) {
		var arr = data.shortcuts;
		if (arr.length > 0) {
			setElementEnabled('ussd_shortcuts', true, false);
			var select = removeOptions('ussd_shortcuts');
			addOption(select, 'own', 'wybierz kod USSD');
			for (var propt in arr) {
				for (var propt1 in arr[propt]) {
					addOption(select, propt1, arr[propt][propt1]);
				}
			}
		} else {
			setElementEnabled('ussd_shortcuts', false, false);
		}
	});
}

function selectussd(code) {
	if (code == 'own') { return; }
	setValue('ussd_code', getValue('ussd_shortcuts'));
}

/*****************************************************************************/

function hideAllUpgradeMessages() {
	setDisplay('upgrade_msg_step1_success', false);
	setDisplay('upgrade_msg_step1_error_noversion', false);
	setDisplay('upgrade_msg_step1_error_generic', false);
	setDisplay('upgrade_msg_step2_success', false);
	setDisplay('upgrade_msg_step2_error_checksum', false);
	setDisplay('upgrade_msg_step2_error_generic', false);
	setDisplay('upgrade_msg_step3_success', false);
	setDisplay('upgrade_msg_step3_error_generic', false);
}

function upgradeStep1() {
	ubus_call('easyconfig', 'upgrade', { 'step': '1' }, function(data) {
		hideAllUpgradeMessages();
		if (data.error) {
			//# 1 nie można pobrać pliku z danymi
			//# 2 nie można znaleźć pliku z firmware
			//# 3 nie ma innej wersji

			if (data.error == 2 || data.error == 3) {
				setDisplay('upgrade_msg_step1_error_noversion', true);
			} else {
				setValue('upgrade_error_code_step1', '#' + data.error);
				setDisplay('upgrade_msg_step1_error_generic', true);
			}
			setDisplay('div_upgrade_step1', true);
			setDisplay('div_upgrade_step2', false);
			setDisplay('div_upgrade_step3', false);
		} else {
			setValue('upgrade_url', data.url);
			setValue('upgrade_sha256sum', data.sha256sum);
			setValue('upgrade_version', data.version);
			setDisplay('upgrade_msg_step1_success', true);

			setDisplay('div_upgrade_step1', false);
			setDisplay('div_upgrade_step2', true);
			setDisplay('div_upgrade_step3', false);
		}
		setDisplay('div_upgrade_msg', true);
	});
}

function upgradeStep2() {
	var url = getValue('upgrade_url');
	var sha256sum = getValue('upgrade_sha256sum');

	ubus_call('easyconfig', 'upgrade', { 'step': '2', 'arg1': url, 'arg2': sha256sum }, function(data) {
		hideAllUpgradeMessages();
		if (data.error) {
			//# 4 brak podanego url
			//# 5 brak podanego sha256sum
			//# 6 nie zgadza się suma kontrolna pobranego pliku

			if (data.error == 6) {
				setDisplay('upgrade_msg_step2_error_checksum', true);
			} else {
				setValue('upgrade_error_code_step2', '#' + data.error);
				setDisplay('upgrade_msg_step2_error_generic', true);
			}

			setDisplay('div_upgrade_step1', true);
			setDisplay('div_upgrade_step2', false);
			setDisplay('div_upgrade_step3', false);
		} else {
			setDisplay('upgrade_msg_step2_success', true);

			setDisplay('div_upgrade_step1', false);
			setDisplay('div_upgrade_step2', false);
			setDisplay('div_upgrade_step3', true);
		}
		setDisplay("div_upgrade_msg", true);
	});
}

function upgradeStep3() {
	var sha256sum = getValue('upgrade_sha256sum');
	var ps = getValue('upgrade_preserve_settings');

	ubus_call_noerror('easyconfig', 'upgrade', { 'step': '3', 'arg1': sha256sum, 'arg2': (ps ? 'true': 'false') }, function(data) {
		hideAllUpgradeMessages();
		if (data.error) {
			//# 7 brak podanego sha256sum
			//# 8 brak pliku do aktualizacji
			//# 9 nie zgadza sie suma kontrolna pliku

			setValue('upgrade_error_code_step3', '#' + data.error);
			setDisplay('upgrade_msg_step3_error_generic', true);
			setDisplay('div_upgrade_step1', true);
		} else {
			setDisplay('upgrade_msg_step3_success', true);
			setDisplay('div_upgrade_step1', false);
		}
		setDisplay('div_upgrade_step2', false);
		setDisplay('div_upgrade_step3', false);
		setDisplay('div_upgrade_msg', true);
	});
}

/*****************************************************************************/

function upvpn(proto, interface, section) {
	if (proto == 'openvpn' && !config.services.openvpnproto) {
		var cmd = [];
		cmd.push('uci set openvpn.' + section + '.enabled=1');
		cmd.push('/etc/init.d/openvpn reload');
		cmd.push('uci revert openvpn');
		execute(cmd, showvpn);
	} else if (proto == 'zerotier') {
		var cmd = [];
		cmd.push('uci set zerotier.global.enabled=1');
		cmd.push('/etc/init.d/zerotier reload');
		cmd.push('uci revert zerotier');
		execute(cmd, showvpn);
	} else {
		ubus_call('network.interface', 'up', { 'interface': interface }, function(data) {
			showvpn();
		});
	}
}

function downvpn(proto, interface, section) {
	if (proto == 'openvpn' && !config.services.openvpnproto) {
		var cmd = [];
		cmd.push('uci set openvpn.' + section + '.enabled=0');
		cmd.push('/etc/init.d/openvpn reload');
		cmd.push('uci revert openvpn');
		execute(cmd, showvpn);
	} else if (proto == 'zerotier') {
		var cmd = [];
		cmd.push('uci set zerotier.global.enabled=0');
		cmd.push('/etc/init.d/zerotier reload');
		cmd.push('uci revert zerotier');
		execute(cmd, showvpn);
	} else {
		ubus_call('network.interface', 'down', { 'interface': interface }, function(data) {
			ubus_call('network.interface', 'up', { 'interface': 'wan' }, function(data1) {
				showvpn();
			});
		});
	}
}

function savevpnkillswitch() {
	var cmd = [];

	if (getValue('vpn_killswitch')) {
		if (config.wan_lanto != '') {
			cmd.push('uci -q del firewall.' + config.wan_lanto);
		}
	} else {
		if (config.wan_lanto == '') {
			cmd.push('uci add firewall forwarding');
			cmd.push('uci set firewall.@forwarding[-1].src=lan');
			cmd.push('uci set firewall.@forwarding[-1].dest=wan');
		}
	}
	cmd.push('uci commit firewall');
	cmd.push('/etc/init.d/firewall restart');
	execute(cmd, showvpn);
}

function showvpn() {
	ubus_call('easyconfig', 'vpn', {}, function(data) {
		setValue('vpn_killswitch', data.wan_lanto == '');
		config.wan_lanto = data.wan_lanto;
		var sorted = sortJSON(data.result, 'name', 'asc');
		if (sorted.length > 0) {
			var html = '<div class="row space">';
			html += '<div class="col-xs-12 col-sm-4">Nazwa</div>';
			html += '<div class="col-xs-3 col-sm-3">Typ</div>';
			html += '<div class="col-xs-7 col-sm-4">Status</div>';
			html += '<div class="col-xs-2 col-sm-1"></div>';
			html += '</div>';
			for (var idx = 0; idx < sorted.length; idx++) {
				html += '<hr><div class="row space"><div class="col-xs-12 col-sm-4 click" onclick="vpndetails(\'' + sorted[idx].proto + '\',\'' + sorted[idx].interface + '\',\'' + (sorted[idx].section ? sorted[idx].section : '') + '\');">' + (escapeHTML(sorted[idx].name)).replaceAll(',', '<br>') + '</div>';
				html += '<div class="col-xs-3 col-sm-3">' + vpntype(sorted[idx].proto) + '</div>';
				if (sorted[idx].up) {
					if (sorted[idx].proto == 'zerotier') {
						html += '<div class="col-xs-7 col-sm-4"><span style="color:var(--ec-success)">aktywny</span></div>';
						html += '<div class="col-xs-2 col-sm-1 labelright">';
						html += '<span class="click" onclick="vpnstatuszerotier(\'' + sorted[idx].section + '\');" title="status"><i data-feather="info"></i></span>';
					} else {
						html += '<div class="col-xs-7 col-sm-4"><span style="color:var(--ec-success)">aktywny</span>, ' + formatDuration(sorted[idx].uptime, false) + ' (od ' + getDateTimeSince(sorted[idx].uptime) + ')</div>';
						html += '<div class="col-xs-2 col-sm-1 labelright">';
						html += '<span class="click" onclick="vpnstatus(\'' + sorted[idx].interface + '\');" title="status"><i data-feather="info"></i></span>';
					}
					html += '<span class="click" onclick="downvpn(\'' + sorted[idx].proto + '\',\'' + sorted[idx].interface + '\',\'' + (sorted[idx].section ? sorted[idx].section : '') + '\');" title="rozłącz"><i data-feather="power"></i></span>';
					html += '</div>';
				} else {
					if (sorted[idx].pending) {
						html += '<div class="col-xs-7 col-sm-4">trwa nawiązywanie połączenia</div>';
						html += '<div class="col-xs-2 col-sm-1 labelright">';
						html += '<span class="click" onclick="downvpn(\'' + sorted[idx].proto + '\',\'' + sorted[idx].interface + '\',\'' + (sorted[idx].section ? sorted[idx].section : '') + '\');" title="rozłącz"><i data-feather="power"></i></span>';
						html += '</div>';
					} else {
						html += '<div class="col-xs-7 col-sm-4">wyłączony</div>';
						html += '<div class="col-xs-2 col-sm-1 labelright">';
						html += '<span class="click" onclick="upvpn(\'' + sorted[idx].proto + '\',\'' + sorted[idx].interface + '\',\'' + (sorted[idx].section ? sorted[idx].section : '') + '\');" title="połącz"><i data-feather="power"></i></span>';
						html += '</div>';
					}
				}
				html += '</div>';
			}
			setValue('div_vpn_content', html);
			showIcon();
		} else {
			setValue('div_vpn_content', '<div class="alert alert-warning">Brak sieci VPN</div>');
		}
	});
}

function vpnstatus(interface) {
	ubus_call('easyconfig', 'vpnstatus', { 'interface': interface }, function(data) {
		var html = '';
		html += createRowForModal('Czas połączenia', formatDuration(data.uptime, false) + ' (od ' + getDateTimeSince(data.uptime) + ')');
		html += createRowForModal('Wysłano', bytesToSize(data.tx));
		html += createRowForModal('Pobrano', bytesToSize(data.rx));
		html += createRowForModal('Adres IP', '<span class="click" onclick="showgeolocation();">' + data.ipaddr + '</span>');

		if (data.proto == 'wireguard') {
			for (var idx = 0; idx < data.peers.length; idx++) {
				html += '<br>';
				html += createRowForModal('Nazwa połączenia', escapeHTML(data.peers[idx].name));
				html += createRowForModal('Wysłano', bytesToSize(data.peers[idx].tx));
				html += createRowForModal('Pobrano', bytesToSize(data.peers[idx].rx));
				var t = '-';
				if (data.peers[idx].last_handshake != '') {
					t = getDateTimeSince(data.peers[idx].last_handshake) + ' (' + formatDuration(data.peers[idx].last_handshake, true) + ' temu)';
				}
				html += createRowForModal('Ostatni kontakt', t);
			}
		}
		showMsg(html);
	});
}

function vpnstatuszerotier(section) {
	ubus_call('easyconfig', 'vpnstatuszerotier', { 'section': section }, function(data) {
		var html = '';
		html += createRowForModal('Adres IP', '<span class="click" onclick="showgeolocation();">' + (data.network.ipaddr ? data.network.ipaddr : '-') + '</span>');
		html += createRowForModal('Sieć', data.network.id);
		html += createRowForModal('Nazwa', data.network.name ? escapeHTML(data.network.name) : '-');
		html += createRowForModal('Typ', data.network.type);
		html += createRowForModal('Status', data.network.status);
		showMsg(html);
	});
}

function vpndetails(proto, interface, section) {
	ubus_call('easyconfig', 'vpndetails', { 'proto': proto, 'interface': interface, 'section': section }, function(data) {
		if (data.proto == 'openvpn') {
			showError('vpn_openvpn_error', '', '');
			setValue('vpn_openvpn_interface', interface);
			setValue('vpn_openvpn_section', data.section);
			setValue('vpn_openvpn_name', data.name);
			setValue('vpn_openvpn_auto', data.autostart);
			if (data.trigger == 'wan') { setValue('vpn_openvpn_auto', 2); }
			setValue('vpn_openvpn_button', (config.button.code != '') ? data.button : false);
			setDisplay('div_vpn_openvpn_button', config.button.code != '');
			setValue('vpn_openvpn_zone_input', data.input);
			setValue('vpn_openvpn_lanto', data.lanto == 1);
			setValue('vpn_openvpn_username', data.username);
			setValue('vpn_openvpn_password', data.password);
			setValue('vpn_openvpn_configtext', data.configtext);
			setDisplay('div_vpn_openvpn', true);
		}
		if (data.proto == 'pptp') {
			showError('vpn_pptp_error', '', '');
			setValue('vpn_pptp_interface', interface);
			setValue('vpn_pptp_name', data.name);
			setValue('vpn_pptp_auto', data.autostart);
			if (data.trigger == 'wan') { setValue('vpn_pptp_auto', 2); }
			setValue('vpn_pptp_button', (config.button.code != '') ? data.button : false);
			setDisplay('div_vpn_pptp_button', config.button.code != '');
			setValue('vpn_pptp_zone_input', data.input);
			setValue('vpn_pptp_lanto', data.lanto == 1);
			setValue('vpn_pptp_server', data.server);
			setValue('vpn_pptp_username', data.username);
			setValue('vpn_pptp_password', data.password);
			setValue('vpn_pptp_mppe', data.mppe == 1);
			setDisplay('div_vpn_pptp', true);
		}
		if (data.proto == 'sstp') {
			showError('vpn_sstp_error', '', '');
			setValue('vpn_sstp_interface', interface);
			setValue('vpn_sstp_name', data.name);
			setValue('vpn_sstp_auto', data.autostart);
			if (data.trigger == 'wan') { setValue('vpn_sstp_auto', 2); }
			setValue('vpn_sstp_button', (config.button.code != '') ? data.button : false);
			setDisplay('div_vpn_sstp_button', config.button.code != '');
			setValue('vpn_sstp_zone_input', data.input);
			setValue('vpn_sstp_lanto', data.lanto == 1);
			setValue('vpn_sstp_server', data.server);
			setValue('vpn_sstp_username', data.username);
			setValue('vpn_sstp_password', data.password);
			setDisplay('div_vpn_sstp', true);
		}
		if (data.proto == 'wireguard') {
			showError('vpn_wireguard_error', '', '');
			setValue('vpn_wireguard_interface', interface);
			setValue('vpn_wireguard_auto', data.autostart);
			if (data.trigger == 'wan') { setValue('vpn_wireguard_auto', 2); }
			setValue('vpn_wireguard_button', (config.button.code != '') ? data.button : false);
			setDisplay('div_vpn_wireguard_button', config.button.code != '');
			setValue('vpn_wireguard_zone_input', data.input);
			setValue('vpn_wireguard_lanto', data.lanto == 1);
			setValue('vpn_wireguard_privkey', data.privkey);
			setValue('vpn_wireguard_pubkey', data.pubkey);
			setValue('vpn_wireguard_port', data.listen_port);

			setValue('vpn_wireguard_ips_content', '');
			setValue('vpn_wireguard_ips', 0);
			for (var idx = 0; idx < data.ips.length; idx++) {
				addwireguardips();
				setValue('vpn_wireguard_ip_' + idx, data.ips[idx][0]);
				setValue('vpn_wireguard_netmask_' + idx, data.ips[idx][1]);
			}

			setValue('vpn_wireguard_peers_content', '');
			setValue('vpn_wireguard_peers', 0);
			for (var idx = 0; idx < data.peers.length; idx++) {
				addwireguardpeer(false);
				setValue('vpn_wireguard_description_' + idx, data.peers[idx].description);
				setValue('vpn_wireguard_enabled_' + idx, data.peers[idx].disabled != 1);
				setValue('vpn_wireguard_pubkey_' + idx, data.peers[idx].pubkey);
				setValue('vpn_wireguard_pskey_' + idx, data.peers[idx].pskey);
				setValue('vpn_wireguard_endpoint_host_' + idx, data.peers[idx].endpoint_host);
				setValue('vpn_wireguard_endpoint_port_' + idx, data.peers[idx].endpoint_port);

				for (var idy = 0; idy < data.peers[idx].allowed_ips.length; idy++) {
					addwireguardallowedips(idx);
					setValue('vpn_wireguard_allowed_ip_' + idx + '_' + idy, data.peers[idx].allowed_ips[idy][0]);
					setValue('vpn_wireguard_allowed_netmask_' + idx + '_' + idy, data.peers[idx].allowed_ips[idy][1]);
				}
			}

			setDisplay('div_vpn_wireguard', true);
		}
		if (data.proto == 'zerotier') {
			showError('vpn_zerotier_error', '', '');
			setValue('vpn_zerotier_interface', interface);
			setValue('vpn_zerotier_section', data.section);
			setValue('vpn_zerotier_name', data.name);
			setValue('vpn_zerotier_auto', data.autostart);
			if (data.trigger == 'wan') { setValue('vpn_zerotier_auto', 2); }
			setValue('vpn_zerotier_button', (config.button.code != '') ? data.button : false);
			setDisplay('div_vpn_zerotier_button', config.button.code != '');
			setValue('vpn_zerotier_zone_input', data.input);
			setValue('vpn_zerotier_lanto', data.lanto == 1);
			setValue('vpn_zerotier_network', data.id);
			setDisplay('div_vpn_zerotier', true);
		}
	});
}

function vpntype(proto) {
	switch (proto) {
		case 'openvpn':
			return 'OpenVPN';
		case 'wireguard':
			return 'WireGuard';
		case 'zerotier':
			return 'ZeroTier';
		default:
			return proto.toUpperCase();
	}
}

function addvpn() {
	var e = removeOptions('vpn_new');
	var arr = (config.services.vpn).sort();
	for (var idx = 0; idx < arr.length; idx++) {
		addOption(e, arr[idx], vpntype(arr[idx]));
	}

	setValue('upload_status', '-');
	setValue('upload_name', '-');
	setValue('upload_size', '-');
	setValue('uploadfile', null);
	setElementEnabled('uploadfile_process', true, true);

	if (((config.services.vpn).includes('openvpn') ||
		(config.services.vpn).includes('wireguard')) &&
		('FileReader' in window)) {
		setDisplay('div_upload', true);
	} else {
		setDisplay('div_upload', false);
	}

	setDisplay('div_vpn_new', true);
}

function savevpnnew() {
	setDisplay('div_vpn_new', false);

	if (getValue('vpn_new') == 'openvpn') {
		showError('vpn_openvpn_error', '', '');
		var interface = getRandomString();
		setValue('vpn_openvpn_interface', interface);
		setValue('vpn_openvpn_section', interface);
		setValue('vpn_openvpn_name', '');
		setValue('vpn_openvpn_auto', 0);
		setValue('vpn_openvpn_button', false);
		setDisplay('div_vpn_openvpn_button', config.button.code != '');
		setValue('vpn_openvpn_zone_input', 'r');
		setValue('vpn_openvpn_lanto', true);
		setValue('vpn_openvpn_username', '');
		setValue('vpn_openvpn_password', '');
		setValue('vpn_openvpn_configtext', '');
		setDisplay('div_vpn_openvpn', true);
	}
	if (getValue('vpn_new') == 'pptp') {
		showError('vpn_pptp_error', '', '');
		setValue('vpn_pptp_interface', getRandomString());
		setValue('vpn_pptp_name', '');
		setValue('vpn_pptp_auto', 0);
		setValue('vpn_pptp_button', false);
		setDisplay('div_vpn_pptp_button', config.button.code != '');
		setValue('vpn_pptp_zone_input', 'r');
		setValue('vpn_pptp_lanto', true);
		setValue('vpn_pptp_server', '');
		setValue('vpn_pptp_username', '');
		setValue('vpn_pptp_password', '');
		setValue('vpn_pptp_mppe', true);
		setDisplay('div_vpn_pptp', true);
	}
	if (getValue('vpn_new') == 'sstp') {
		showError('vpn_sstp_error', '', '');
		setValue('vpn_sstp_interface', getRandomString());
		setValue('vpn_sstp_name', '');
		setValue('vpn_sstp_auto', 0);
		setValue('vpn_sstp_button', false);
		setDisplay('div_vpn_sstp_button', config.button.code != '');
		setValue('vpn_sstp_zone_input', 'r');
		setValue('vpn_sstp_lanto', true);
		setValue('vpn_sstp_server', '');
		setValue('vpn_sstp_username', '');
		setValue('vpn_sstp_password', '');
		setDisplay('div_vpn_sstp', true);
	}
	if (getValue('vpn_new') == 'wireguard') {
		showError('vpn_wireguard_error', '', '');
		setValue('vpn_wireguard_interface', getRandomString());
		setValue('vpn_wireguard_auto', 0);
		setValue('vpn_wireguard_button', false);
		setDisplay('div_vpn_wireguard_button', config.button.code != '');
		setValue('vpn_wireguard_zone_input', 'r');
		setValue('vpn_wireguard_lanto', true);
		setValue('vpn_wireguard_privkey', '');
		setValue('vpn_wireguard_pubkey', '');
		setValue('vpn_wireguard_port', '');

		setValue('vpn_wireguard_ips_content', '');
		setValue('vpn_wireguard_ips', 0);
		addwireguardips();

		setValue('vpn_wireguard_peers_content', '');
		setValue('vpn_wireguard_peers', 0);
		addwireguardpeer(true);

		setDisplay('div_vpn_wireguard', true);
	}
	if (getValue('vpn_new') == 'zerotier') {
		showError('vpn_zerotier_error', '', '');
		var interface = getRandomString();
		setValue('vpn_zerotier_interface', interface);
		setValue('vpn_zerotier_section', interface);
		setValue('vpn_zerotier_name', '');
		setValue('vpn_zerotier_auto', 0);
		setValue('vpn_zerotier_button', false);
		setDisplay('div_vpn_zerotier_button', config.button.code != '');
		setValue('vpn_zerotier_zone_input', 'r');
		setValue('vpn_zerotier_lanto', true);
		setValue('vpn_zerotier_network', '');
		setDisplay('div_vpn_zerotier', true);
	}
}

function vpn_parse_openvpn() {
	closevpnnew();

	showError('vpn_openvpn_error', '', '');
	var interface = getRandomString();
	setValue('vpn_openvpn_interface', interface);
	setValue('vpn_openvpn_section', interface);
	setValue('vpn_openvpn_name', '');
	setValue('vpn_openvpn_auto', 0);
	setValue('vpn_openvpn_button', false);
	setDisplay('div_vpn_openvpn_button', config.button.code != '');
	setValue('vpn_openvpn_zone_input', 'r');
	setValue('vpn_openvpn_lanto', true);
	setValue('vpn_openvpn_username', '');
	setValue('vpn_openvpn_password', '');
	setValue('vpn_openvpn_configtext', uploaded_config);
	setDisplay('div_vpn_openvpn', true);
	uploaded_config = '';
}

function vpn_parse_wireguard() {
	closevpnnew();

	showError('vpn_wireguard_error', '', '');
	setValue('vpn_wireguard_interface', getRandomString());
	setValue('vpn_wireguard_auto', 0);
	setValue('vpn_wireguard_button', false);
	setDisplay('div_vpn_wireguard_button', config.button.code != '');
	setValue('vpn_wireguard_zone_input', 'r');
	setValue('vpn_wireguard_lanto', true);
	setValue('vpn_wireguard_privkey', '');
	setValue('vpn_wireguard_pubkey', '');
	setValue('vpn_wireguard_port', '');

	setValue('vpn_wireguard_ips_content', '');
	setValue('vpn_wireguard_ips', 0);
	addwireguardips();

	setValue('vpn_wireguard_peers_content', '');
	setValue('vpn_wireguard_peers', 0);

	var hasInterface = false;
	var hasPeer = false;
	var lines = uploaded_config.split('\n');
	lines.forEach(function(line) {
		if (line.toLowerCase().indexOf('[interface]') != -1) {
			hasInterface = true;
			hasPeer = false;
			return;
		}
		if (line.toLowerCase().indexOf('[peer]') != -1) {
			hasInterface = false;
			hasPeer = true;
			addwireguardpeer(true);
			return;
		}
		if (hasInterface) {
			if (line.toLowerCase().indexOf('privatekey') != -1) {
				var match = line.match(/privatekey\s*=\s*(.*)/i);
				if (match) {
					setValue('vpn_wireguard_privkey', match[1]);
					addwireguardkeys(match[1]);
				}
				return;
			}
			if (line.toLowerCase().indexOf('listenport') != -1) {
				var match = line.match(/listenport\s*=\s*(.*)/i);
				if (match) {
					setValue('vpn_wireguard_port', match[1]);
				}
				return;
			}
			if (line.toLowerCase().indexOf('address') != -1) {
				var match = line.match(/address\s*=\s*(.*)/i);
				if (match) {
					var jdx = getValue('vpn_wireguard_ips') - 1;
					var ips = match[1].split(',').map(item => item.trim());
					for (var kdx = 0; kdx < ips.length; kdx++) {
						if (kdx > 0) {
							addwireguardips();
							jdx++;
						}
						setValue('vpn_wireguard_ip_' + jdx, ips[kdx].split('/')[0]);
						setValue('vpn_wireguard_netmask_' + jdx, cidrToMask(ips[kdx].split('/')[1]));
					}
				}
				return;
			}
		}
		if (hasPeer) {
			var idx = getValue('vpn_wireguard_peers') - 1;

			if (line.toLowerCase().indexOf('publickey') != -1) {
				var match = line.match(/publickey\s*=\s*(.*)/i);
				if (match) {
					setValue('vpn_wireguard_pubkey_' + idx, match[1]);
				}
				return;
			}
			if (line.toLowerCase().indexOf('presharedkey') != -1) {
				var match = line.match(/presharedkey\s*=\s*(.*)/i);
				if (match) {
					setValue('vpn_wireguard_pskey_' + idx, match[1]);
				}
				return;
			}
			if (line.toLowerCase().indexOf('endpoint') != -1) {
				var match = line.match(/endpoint\s*=\s*(.*)/i);
				if (match) {
					setValue('vpn_wireguard_description_' + idx, match[1]);
					var endpoint = match[1].split(':').map(item => item.trim());
					if (endpoint.length == 2) {
						setValue('vpn_wireguard_endpoint_host_' + idx, endpoint[0]);
						setValue('vpn_wireguard_endpoint_port_' + idx, endpoint[1]);
					}
				}
				return;
			}
			if (line.toLowerCase().indexOf('allowedips') != -1) {
				var match = line.match(/allowedips\s*=\s*(.*)/i);
				if (match) {
					var jdx = getValue('vpn_wireguard_allowed_ips_' + idx) - 1;
					var ips = match[1].split(',').map(item => item.trim());
					for (var kdx = 0; kdx < ips.length; kdx++) {
						if (ips[kdx] == '::/0') { continue; }
						if (kdx > 0) {
							addwireguardallowedips(idx);
							jdx++;
						}
						setValue('vpn_wireguard_allowed_ip_' + idx + '_' + jdx, ips[kdx].split('/')[0]);
						setValue('vpn_wireguard_allowed_netmask_' + idx + '_' + jdx, cidrToMask(ips[kdx].split('/')[1]));
					}
				}
				return;
			}
		}
	});

	setDisplay('div_vpn_wireguard', true);
	uploaded_config = '';
}

function closevpnnew() {
	setDisplay('div_vpn_new', false);
}

function cancelopenvpn() {
	setDisplay('div_vpn_openvpn', false);
}

function removeopenvpn() {
	cancelopenvpn();
	setValue('dialog_val', getValue('vpn_openvpn_interface'));
	setValue('dialog_val1', getValue('vpn_openvpn_section'));
	showDialog('Usunąć VPN "' + escapeHTML(getValue('vpn_openvpn_name')) + '" (typu ' + vpntype('openvpn') + ')?', 'Anuluj', 'Usuń', okremoveopenvpn);
}

function okremoveopenvpn() {
	var cmd = [];
	var interface = getValue('dialog_val');
	var section = getValue('dialog_val1');

	if (interface != '') {
		cmd.push('ifdown ' + interface);
		if (config.services.openvpnproto) {
			cmd.push('CFG=$(uci -q get network.' + interface + '.config)');
		}
		cmd.push('uci -q del network.' + interface);
		cmd.push('uci -q del firewall.' + interface);
		cmd.push('uci -q del firewall.f1' + interface);
		cmd.push('uci -q del firewall.f2' + interface);
	}
	if (!config.services.openvpnproto) {
		cmd.push('CFG=$(uci -q get openvpn.' + section + '.config)');
		cmd.push('uci -q del openvpn.' + section);
	}
	cmd.push('if [ -f "$CFG" ]; then');
	cmd.push(' rm "$CFG"');
	cmd.push('fi');
	if (config.services.openvpnproto) {
		cmd.push('T=$(dirname "$CFG")');
		cmd.push('if [ "$T" = "/etc/openvpn/' + interface + '" ]; then');
		cmd.push(' [ -d "$T" ] && rm -r "$T"');
		cmd.push('fi');
	}
	cmd.push('uci commit');
	cmd.push('reload_config');
	cmd.push('ubus call network reload');
	execute(cmd, showvpn);
}

function saveopenvpn() {
	var cmd = [];

	showError('vpn_openvpn_error', '', '');
	if (getValue('vpn_openvpn_name') == '') {
		showError('vpn_openvpn_error', 'vpn_openvpn_name', 'Błąd w polu ' + getLabelText('vpn_openvpn_name'));
		return;
	}
	if (getValue('vpn_openvpn_username') != '') {
		if (getValue('vpn_openvpn_password') == '') {
			showError('vpn_openvpn_error', 'vpn_openvpn_password', 'Błąd w polu ' + getLabelText('vpn_openvpn_password'));
			return;
		}
	}
	var configtext = getValue('vpn_openvpn_configtext');
	if (configtext == '') {
		showError('vpn_openvpn_error', 'vpn_openvpn_configtext', 'Błąd w polu ' + getLabelText('vpn_openvpn_configtext'));
		return;
	} else {
		if (configtext.indexOf('client') == -1) {
			showError('vpn_openvpn_error', 'vpn_openvpn_configtext', 'Plik konfiguracyjny nie zawiera opcji "client"');
			return;
		}
		if (configtext.indexOf('remote') == -1) {
			showError('vpn_openvpn_error', 'vpn_openvpn_configtext', 'Plik konfiguracyjny nie zawiera opcji "remote"');
			return;
		}
		if (configtext.indexOf('dev') == -1) {
			showError('vpn_openvpn_error', 'vpn_openvpn_configtext', 'Plik konfiguracyjny nie zawiera opcji "dev"');
			return;
		}
	}
	cleanError('vpn_openvpn_configtext');

	cancelopenvpn();

	var interface = getValue('vpn_openvpn_interface');
	if (interface == '') {
		interface = getRandomString();
	}

	var path = '/tmp/' + getRandomString();

	cmd.push('uci set network.' + interface + '=interface');
	if (config.devicesection) {
		cmd.push('uci set network.' + interface + '.device=' + interface);
	} else {
		cmd.push('uci set network.' + interface + '.ifname=' + interface);
	}

	if (config.services.openvpnproto) {
		cmd.push('uci set network.' + interface + '.proto=openvpn');
		cmd.push('uci set network.' + interface + '.name="' + escapeShell(getValue('vpn_openvpn_name')) + '"');
		cmd.push('uci set network.' + interface + '.username="' + escapeShell(getValue('vpn_openvpn_username')) + '"');
		cmd.push('uci set network.' + interface + '.password="' + escapeShell(getValue('vpn_openvpn_password')) + '"');
		cmd.push('uci set network.' + interface + '.dev_type=tun');
		cmd.push('CFG=$(uci -q get network.' + interface + '.config)');
		cmd.push('if [ ! -e "$CFG" ]; then');
		cmd.push(' mkdir -p /etc/openvpn/' + interface);
		cmd.push(' CFG="/etc/openvpn/' + interface + '/' + interface + '_config.cfg"');
		cmd.push('fi');
		cmd.push('uci set network.' + interface + '.config=$CFG');
		cmd.push('echo "dev ' + interface + '" > $CFG');
		cmd.push('sed "/^dev[[:space:]].*/d" ' + path + ' >> $CFG');
	} else {
		cmd.push('uci set network.' + interface + '.proto=none');
		var section = getValue('vpn_openvpn_section');
		cmd.push('uci set openvpn.' + section + '=openvpn');
		cmd.push('uci set openvpn.' + section + '.name="' + escapeShell(getValue('vpn_openvpn_name')) + '"');
		cmd.push('uci set openvpn.' + section + '.username="' + escapeShell(getValue('vpn_openvpn_username')) + '"');
		cmd.push('uci set openvpn.' + section + '.password="' + escapeShell(getValue('vpn_openvpn_password')) + '"');
		cmd.push('uci set openvpn.' + section + '.dev=' + interface);
		cmd.push('uci set openvpn.' + section + '.dev_type=tun');
		cmd.push('CFG=$(uci -q get openvpn.' + section + '.config)');
		cmd.push('if [ ! -e "$CFG" ]; then');
		cmd.push(' mkdir -p /etc/openvpn/');
		cmd.push(' CFG="/etc/openvpn/' + interface + '"');
		cmd.push('fi');
		cmd.push('uci set openvpn.' + section + '.config=$CFG');
		cmd.push('cat ' + path + ' > $CFG');
	}
	cmd.push('rm ' + path);

	setVpnFirewall(cmd, interface, getValue('vpn_openvpn_zone_input'), getValue('vpn_openvpn_lanto'));

	if (getValue('vpn_openvpn_button')) {
		cmd.push('uci set easyconfig.vpn=button');
		cmd.push('uci set easyconfig.vpn.interface=' + interface);
	} else {
		cmd.push('T=$(uci -q get easyconfig.vpn.interface)');
		cmd.push('if [ "x$T" = "x' + interface + '" ]; then');
		cmd.push(' uci -q del easyconfig.vpn.interface');
		cmd.push('fi');
	}

	if (config.services.openvpnproto) {
		setVpnTrigger(cmd, interface, getValue('vpn_openvpn_auto'));
	} else {
		switch (parseInt(getValue('vpn_openvpn_auto'))) {
			case 0:
				cmd.push('uci set openvpn.' + section + '.enabled=0');
				cmd.push('uci -q del openvpn.' + section + '.trigger');
				break;
			case 1:
				cmd.push('uci set openvpn.' + section + '.enabled=1');
				cmd.push('uci -q del openvpn.' + section + '.trigger');
				break;
			case 2:
				cmd.push('uci set openvpn.' + section + '.enabled=0');
				cmd.push('uci set openvpn.' + section + '.trigger=wan');
				break;
		}
		cmd.push('uci commit');
		cmd.push('ubus call network reload');
		cmd.push('/etc/init.d/openvpn restart');
	}

	ubus_call('file', 'write', { 'path': path, 'data': configtext }, function() {
		execute(cmd, showvpn);
	});
}

function cancelpptp() {
	setDisplay('div_vpn_pptp', false);
}

function removepptp() {
	cancelpptp();
	setValue('dialog_val', getValue('vpn_pptp_interface'));
	showDialog('Usunąć VPN "' + escapeHTML(getValue('vpn_pptp_name')) + '" (typu ' + vpntype('pptp') + ')?', 'Anuluj', 'Usuń', okremovevpn);
}

function okremovevpn() {
	var cmd = [];
	var interface = getValue('dialog_val');
	cmd.push('ifdown ' + interface);
	cmd.push('uci -q del network.' + interface);
	cmd.push('uci -q del firewall.' + interface);
	cmd.push('uci -q del firewall.f1' + interface);
	cmd.push('uci -q del firewall.f2' + interface);
	cmd.push('uci commit');
	cmd.push('reload_config');
	cmd.push('ubus call network reload');

	execute(cmd, showvpn);
}

function savepptp() {
	var cmd = [];

	showError('vpn_pptp_error', '', '');
	if (getValue('vpn_pptp_name') == '') {
		showError('vpn_pptp_error', 'vpn_pptp_name', 'Błąd w polu ' + getLabelText('vpn_pptp_name'));
		return;
	}
	if (validateHost(getValue('vpn_pptp_server')) != 0) {
		showError('vpn_pptp_error', 'vpn_pptp_server', 'Błąd w polu ' + getLabelText('vpn_pptp_server'));
		return;
	}

	cancelpptp();

	var interface = getValue('vpn_pptp_interface');
	cmd.push('uci set network.' + interface + '=interface');
	cmd.push('uci set network.' + interface + '.proto=pptp');
	cmd.push('uci set network.' + interface + '.name="' + escapeShell(getValue('vpn_pptp_name')) + '"');
	cmd.push('uci set network.' + interface + '.server="' + getValue('vpn_pptp_server') + '"');
	cmd.push('uci set network.' + interface + '.username="' + escapeShell(getValue('vpn_pptp_username')) + '"');
	cmd.push('uci set network.' + interface + '.password="' + escapeShell(getValue('vpn_pptp_password')) + '"');
	if (getValue('vpn_pptp_mppe')) {
		cmd.push('uci -q del network.' + interface + '.pppd_options');
	} else {
		cmd.push('uci set network.' + interface + '.pppd_options="nomppe"');
	}

	setVpnFirewall(cmd, interface, getValue('vpn_pptp_zone_input'), getValue('vpn_pptp_lanto'));

	if (getValue('vpn_pptp_button')) {
		cmd.push('uci set easyconfig.vpn=button');
		cmd.push('uci set easyconfig.vpn.interface=' + interface);
	} else {
		cmd.push('T=$(uci -q get easyconfig.vpn.interface)');
		cmd.push('if [ "x$T" = "x' + interface + '" ]; then');
		cmd.push(' uci -q del easyconfig.vpn.interface');
		cmd.push('fi');
	}

	setVpnTrigger(cmd, interface, getValue('vpn_pptp_auto'));

	execute(cmd, showvpn);
}

function cancelsstp() {
	setDisplay('div_vpn_sstp', false);
}

function removesstp() {
	cancelsstp();
	setValue('dialog_val', getValue('vpn_sstp_interface'));
	showDialog('Usunąć VPN "' + escapeHTML(getValue('vpn_sstp_name')) + '" (typu ' + vpntype('sstp') + ')?', 'Anuluj', 'Usuń', okremovevpn);
}

function savesstp() {
	var cmd = [];

	showError('vpn_sstp_error', '', '');
	if (getValue('vpn_sstp_name') == '') {
		showError('vpn_sstp_error', 'vpn_sstp_name', 'Błąd w polu ' + getLabelText('vpn_sstp_name'));
		return;
	}
	if (validateHost(getValue('vpn_sstp_server')) != 0) {
		showError('vpn_sstp_error', 'vpn_sstp_server', 'Błąd w polu ' + getLabelText('vpn_sstp_server'));
		return;
	}

	cancelsstp();

	var interface = getValue('vpn_sstp_interface');
	cmd.push('uci set network.' + interface + '=interface');
	cmd.push('uci set network.' + interface + '.proto=sstp');
	cmd.push('uci set network.' + interface + '.name="' + escapeShell(getValue('vpn_sstp_name')) + '"');
	cmd.push('uci set network.' + interface + '.server="' + getValue('vpn_sstp_server') + '"');
	cmd.push('uci set network.' + interface + '.username="' + escapeShell(getValue('vpn_sstp_username')) + '"');
	cmd.push('uci set network.' + interface + '.password="' + escapeShell(getValue('vpn_sstp_password')) + '"');

	setVpnFirewall(cmd, interface, getValue('vpn_sstp_zone_input'), getValue('vpn_sstp_lanto'));

	if (getValue('vpn_sstp_button')) {
		cmd.push('uci set easyconfig.vpn=button');
		cmd.push('uci set easyconfig.vpn.interface=' + interface);
	} else {
		cmd.push('T=$(uci -q get easyconfig.vpn.interface)');
		cmd.push('if [ "x$T" = "x' + interface + '" ]; then');
		cmd.push(' uci -q del easyconfig.vpn.interface');
		cmd.push('fi');
	}

	setVpnTrigger(cmd, interface, getValue('vpn_sstp_auto'));

	execute(cmd, showvpn);
}

function addwireguardkeys(privkey) {
	ubus_call('easyconfig', 'getwireguardkeys', { 'privkey': privkey }, function(data) {
		setValue('vpn_wireguard_privkey', data.privkey);
		setValue('vpn_wireguard_pubkey', data.pubkey);
	});
}

function cancelwireguard() {
	setDisplay('div_vpn_wireguard', false);
}

function addwireguardips() {
	var idx = parseInt(getValue('vpn_wireguard_ips')) || 0;
	var html = ('<div id="div_vpn_wireguard_ips_idx">' + document.getElementById('div_vpn_wireguard_ips_template').innerHTML + '</div>').replaceAll('idx', idx);
	document.getElementById('vpn_wireguard_ips_content').insertAdjacentHTML('beforeend', html);
	setValue('vpn_wireguard_netmask_' + idx, '255.255.255.0');
	idx++;
	setValue('vpn_wireguard_ips', idx);
}

function removewireguardips(idx) {
	document.getElementById('div_vpn_wireguard_ips_' + idx).remove();
}

function addwireguardpeer(withallowedip) {
	var idx = parseInt(getValue('vpn_wireguard_peers')) || 0;
	var html = ('<div id="div_vpn_wireguard_peer_idx">' + document.getElementById('div_vpn_wireguard_peer_template').innerHTML + '</div>').replaceAll('idx', idx);
	document.getElementById('vpn_wireguard_peers_content').insertAdjacentHTML('beforeend', html);
	if (withallowedip) { addwireguardallowedips(idx); }
	setValue('vpn_wireguard_enabled_' + idx, true);
	idx++;
	setValue('vpn_wireguard_peers', idx);
}

function removewireguardpeer(idx) {
	document.getElementById('div_vpn_wireguard_peer_' + idx).remove();
}

function addwireguardallowedips(idx) {
	var idy = parseInt(getValue('vpn_wireguard_allowed_ips_' + idx)) || 0;
	var html = ('<div id="div_vpn_wireguard_allowed_ips_' + idx + '_' + idy + '">' + document.getElementById('div_vpn_wireguard_allowed_ips_idx_template').innerHTML + '</div>').replaceAll('idx', idx).replaceAll('idy', idy);
	document.getElementById('vpn_wireguard_allowed_ips_' + idx + '_content').insertAdjacentHTML('beforeend', html);
	setValue('vpn_wireguard_allowed_ip_' + idx + '_' + idy, '0.0.0.0');
	setValue('vpn_wireguard_allowed_netmask_' + idx + '_' + idy, '0.0.0.0');
	idy++;
	setValue('vpn_wireguard_allowed_ips_' + idx, idy);
}

function removewireguardallowedips(idx, idy) {
	document.getElementById('div_vpn_wireguard_allowed_ips_' + idx + '_' + idy).remove();
}

function removewireguard() {
	cancelwireguard();
	setValue('dialog_val', getValue('vpn_wireguard_interface'));
	showDialog('Usunąć ten VPN (typu ' + vpntype('wireguard') + ')?', 'Anuluj', 'Usuń', okremovewireguard);
}

function okremovewireguard() {
	var cmd = [];

	var interface = getValue('dialog_val');
	cmd.push('ifdown ' + interface);
	cmd.push('uci -q del network.' + interface);
	cmd.push('T=$(uci show network | awk -F[.=] \'/=wireguard_' + interface + '$/{print $2}\' | sort -r)');
	cmd.push('for i in $T; do uci -q del network.$i; done');
	cmd.push('uci -q del firewall.' + interface);
	cmd.push('uci -q del firewall.f1' + interface);
	cmd.push('uci -q del firewall.f2' + interface);
	cmd.push('uci -q del firewall.r' + interface);
	cmd.push('uci commit');
	cmd.push('reload_config');
	cmd.push('ubus call network reload');

	execute(cmd, showvpn);
}

function savewireguard() {
	var cmd = [];

	showError('vpn_wireguard_error', '', '');
	if (validateLengthRange(getValue('vpn_wireguard_privkey'), 44, 44) != 0) {
		showError('vpn_wireguard_error', 'vpn_wireguard_privkey', 'Błąd w polu ' + getLabelText('vpn_wireguard_privkey'));
		return;
	}
	if (validateLengthRange(getValue('vpn_wireguard_pubkey'), 44, 44) != 0) {
		showError('vpn_wireguard_error', 'vpn_wireguard_pubkey', 'Błąd w polu ' + getLabelText('vpn_wireguard_pubkey') + '<br><br>Klucz prywatny ma nieprawidłową długość lub format');
		return;
	}
	var tmp = getValue('vpn_wireguard_port');
	if (tmp != '') {
		if (validateNumericRange(tmp, 0, 65535) != 0) {
			showError('vpn_wireguard_error', 'vpn_wireguard_port', 'Błąd w polu ' + getLabelText('vpn_wireguard_port'));
			return;
		}
	}

	var cnt = parseInt(getValue('vpn_wireguard_ips')) || 0;
	for (var idx = 0; idx < cnt; idx++) {
		var e = document.getElementById('vpn_wireguard_ip_' + idx);
		if (e) {
			if (validateIP(e.value) != 0) {
				showError('vpn_wireguard_error', 'vpn_wireguard_ip_' + idx, 'Błąd w polu ' + getLabelText('vpn_wireguard_ip_' + idx));
				return;
			}
			cleanError('vpn_wireguard_ip_' + idx);
			if (checkIpType(e.value, getValue('vpn_wireguard_netmask_' + idx)) != 1) {
				proofreadText(document.getElementById('vpn_wireguard_ip_' + idx), function(text){ return 0; }, 1);
				showError('vpn_wireguard_error', 'vpn_wireguard_ip_' + idx, 'Błąd w polu ' + getLabelText('vpn_wireguard_ip_' + idx) + '<br><br>Adres IP jest spoza zakresu adresacji sieci');
				return;
			}
		}
	}

	cnt = parseInt(getValue('vpn_wireguard_peers')) || 0;
	for (var idx = 0; idx < cnt; idx++) {
		e = document.getElementById('vpn_wireguard_description_' + idx);
		if (!e) { continue; }

		if (validateLengthRange(e.value, 1, 255) != 0) {
			showError('vpn_wireguard_error', 'vpn_wireguard_description_' + idx, 'Błąd w polu ' + getLabelText('vpn_wireguard_description_' + idx));
			return;
		}
		if (validateLengthRange(getValue('vpn_wireguard_pubkey_' + idx), 44, 44) != 0) {
			showError('vpn_wireguard_error', 'vpn_wireguard_pubkey_' + idx, 'Błąd w polu ' + getLabelText('vpn_wireguard_pubkey_' + idx));
			return;
		}
		tmp = getValue('vpn_wireguard_pskey_' + idx);
		if (tmp != '') {
			if (validateLengthRange(tmp, 44, 44) != 0) {
				showError('vpn_wireguard_error', 'vpn_wireguard_pskey_' + idx, 'Błąd w polu ' + getLabelText('vpn_wireguard_pskey_' + idx));
				return;
			}
		}
		tmp = getValue('vpn_wireguard_endpoint_host_' + idx);
		if (tmp != '') {
			if (validateHost(tmp) != 0) {
				showError('vpn_wireguard_error', 'vpn_wireguard_endpoint_host_' + idx, 'Błąd w polu ' + getLabelText('vpn_wireguard_endpoint_host_' + idx));
				return;
			}
		}
		tmp = getValue('vpn_wireguard_endpoint_port_' + idx);
		if (tmp != '') {
			if (validateNumericRange(tmp, 0, 65535) != 0) {
				showError('vpn_wireguard_error', 'vpn_wireguard_endpoint_port_' + idx, 'Błąd w polu ' + getLabelText('vpn_wireguard_endpoint_port_' + idx));
				return;
			}
		}
		var cnt1 = getValue('vpn_wireguard_allowed_ips_' + idx);
		for (var idy = 0; idy < cnt1; idy++) {
			e = document.getElementById('vpn_wireguard_allowed_ip_' + idx + '_' + idy);
			if (e) {
				if (validateIP(e.value) > 1) {
					showError('vpn_wireguard_error', 'vpn_wireguard_allowed_ip_' + idx + '_' + idy, 'Błąd w polu ' + getLabelText('vpn_wireguard_allowed_ip_' + idx + '_' + idy));
					return;
				}
				cleanError('vpn_wireguard_allowed_ip_' + idx + '_' + idy);
				var ret = checkIpType(e.value, getValue('vpn_wireguard_allowed_netmask_' + idx + '_' + idy));
				if (ret == -1 || ret == 255) {
					proofreadText(document.getElementById('vpn_wireguard_allowed_ip_' + idx + '_' + idy), function(text){ return 0; }, 1);
					showError('vpn_wireguard_error', 'vpn_wireguard_allowed_ip_' + idx + '_' + idy, 'Błąd w polu ' + getLabelText('vpn_wireguard_allowed_ip_' + idx + '_' + idy) + '<br><br>Adres IP jest spoza zakresu adresacji sieci');
					return;
				}
			}
		}
	}

	cancelwireguard();

	var interface = getValue('vpn_wireguard_interface');
	cmd.push('uci set network.' + interface + '=interface');
	cmd.push('uci set network.' + interface + '.proto=wireguard');
	cmd.push('uci set network.' + interface + '.private_key="' + getValue('vpn_wireguard_privkey') + '"');
	var port = getValue('vpn_wireguard_port');
	if (port != '') {
		cmd.push('uci set network.' + interface + '.listen_port=' + port);
		cmd.push('uci set firewall.r' + interface + '=rule');
		cmd.push('uci set firewall.r' + interface + '.name=' + interface);
		cmd.push('uci set firewall.r' + interface + '.src=wan');
		cmd.push('uci set firewall.r' + interface + '.target=ACCEPT');
		cmd.push('uci set firewall.r' + interface + '.proto=udp');
		cmd.push('uci set firewall.r' + interface + '.dest_port=' + port);
	} else {
		cmd.push('uci -q del firewall.r' + interface);
	}
	cmd.push('uci -q del network.' + interface + '.addresses');

	cnt = parseInt(getValue('vpn_wireguard_ips')) || 0;
	for (var idx = 0; idx < cnt; idx++) {
		e = document.getElementById('vpn_wireguard_ip_' + idx);
		if (e) {
			cmd.push('uci add_list network.' + interface + '.addresses="' + getValue('vpn_wireguard_ip_' + idx) + '/' + maskToCidr(getValue('vpn_wireguard_netmask_' + idx)) + '"');
		}
	}

	cmd.push('T=$(uci show network | awk -F[.=] \'/=wireguard_' + interface + '$/{print $2}\' | sort -r)');
	cmd.push('for i in $T; do uci -q del network.$i; done');

	cnt = parseInt(getValue('vpn_wireguard_peers')) || 0;
	for (var idx = 0; idx < cnt; idx++) {
		e = document.getElementById('vpn_wireguard_description_' + idx);
		if (!e) { continue; }

		cmd.push('uci add network wireguard_' + interface);
		if (getValue('vpn_wireguard_enabled_' + idx) == false) {
			cmd.push('uci set network.@wireguard_' + interface + '[-1].disabled=1');
		}
		cmd.push('uci set network.@wireguard_' + interface + '[-1].description="' + escapeShell(getValue('vpn_wireguard_description_' + idx)) + '"');
		cmd.push('uci set network.@wireguard_' + interface + '[-1].public_key="' + getValue('vpn_wireguard_pubkey_' + idx) + '"');
		cmd.push('uci set network.@wireguard_' + interface + '[-1].preshared_key="' + getValue('vpn_wireguard_pskey_' + idx) + '"');
		cmd.push('uci set network.@wireguard_' + interface + '[-1].endpoint_host="' + getValue('vpn_wireguard_endpoint_host_' + idx) + '"');
		cmd.push('uci set network.@wireguard_' + interface + '[-1].endpoint_port="' + getValue('vpn_wireguard_endpoint_port_' + idx) + '"');
		cmd.push('uci set network.@wireguard_' + interface + '[-1].persistent_keepalive=25');
		cmd.push('uci set network.@wireguard_' + interface + '[-1].route_allowed_ips=1');

		cnt1 = getValue('vpn_wireguard_allowed_ips_' + idx);
		for (var idy = 0; idy < cnt1; idy++) {
			e = document.getElementById('vpn_wireguard_allowed_ip_' + idx + '_' + idy);
			if (e) {
				cmd.push('uci add_list network.@wireguard_' + interface + '[-1].allowed_ips="' + getValue('vpn_wireguard_allowed_ip_' + idx + '_' + idy) + '/' + maskToCidr(getValue('vpn_wireguard_allowed_netmask_' + idx + '_' + idy)) + '"');
			}
		}
	}

	setVpnFirewall(cmd, interface, getValue('vpn_wireguard_zone_input'), getValue('vpn_wireguard_lanto'));

	if (getValue('vpn_wireguard_button')) {
		cmd.push('uci set easyconfig.vpn=button');
		cmd.push('uci set easyconfig.vpn.interface=' + interface);
	} else {
		cmd.push('T=$(uci -q get easyconfig.vpn.interface)');
		cmd.push('if [ "x$T" = "x' + interface + '" ]; then');
		cmd.push(' uci -q del easyconfig.vpn.interface');
		cmd.push('fi');
	}

	setVpnTrigger(cmd, interface, getValue('vpn_wireguard_auto'));

	execute(cmd, showvpn);
}

function cancelzerotier() {
	setDisplay('div_vpn_zerotier', false);
}

function removezerotier() {
	cancelzerotier();
	setValue('dialog_val', getValue('vpn_zerotier_section'));
	showDialog('Usunąć VPN "' + escapeHTML(getValue('vpn_zerotier_name')) + '" (typu ' + vpntype('zerotier') + ')?', 'Anuluj', 'Usuń', okremovezerotier);
}

function okremovezerotier() {
	var cmd = [];

	cmd.push('uci -q del zerotier.' + getValue('dialog_val'));
	cmd.push('T=$(uci show zerotier | awk \'/=network$/\' | wc -l)');
	cmd.push('if [ "$T" = "0" ]; then');
	cmd.push(' uci set zerotier.global.enabled=0');
	cmd.push(' uci -q del zerotier.global.secret');
	cmd.push('fi');
	cmd.push('uci commit');
	cmd.push('/etc/init.d/zerotier restart');

	execute(cmd, showvpn);
}

function savezerotier() {
	var cmd = [];

	showError('vpn_zerotier_error', '', '');
	if (getValue('vpn_zerotier_name') == '') {
		showError('vpn_zerotier_error', 'vpn_zerotier_name', 'Błąd w polu ' + getLabelText('vpn_zerotier_name'));
		return;
	}
	if (validateLengthRange(getValue('vpn_zerotier_network'), 16, 16) != 0) {
		showError('vpn_zerotier_error', 'vpn_zerotier_network', 'Błąd w polu ' + getLabelText('vpn_zerotier_network'));
		return;
	}

	cancelzerotier();

	var interface = getValue('vpn_zerotier_interface');
	var section = getValue('vpn_zerotier_section');
	if (interface == '') {
		interface = getRandomString();
	}

	cmd.push('uci set zerotier.' + section + '=network');
	cmd.push('uci set zerotier.' + section + '.name="' + escapeShell(getValue('vpn_zerotier_name')) + '"');
	var ztnetwork = getValue('vpn_zerotier_network');
	cmd.push('uci set zerotier.' + section + '.id=' + ztnetwork);
	cmd.push('uci set zerotier.' + section + '.allow_managed=1');
	cmd.push('uci set zerotier.' + section + '.allow_global=0');
	cmd.push('uci set zerotier.' + section + '.allow_default=0');
	cmd.push('uci set zerotier.' + section + '.allow_dns=0');

	cmd.push('uci set zerotier.global.copy_config_path=1');
	cmd.push('uci set zerotier.global.config_path="/etc/zerotier"');
	cmd.push('mkdir -p /etc/zerotier');
	cmd.push('touch /etc/zerotier/devicemap');
	cmd.push('sed -i "/' + ztnetwork + '=zt/d" /etc/zerotier/devicemap');
	cmd.push('echo "' + ztnetwork + '=zt' + interface + '" >> /etc/zerotier/devicemap');

	cmd.push('uci set network.' + interface + '=interface');
	cmd.push('uci set network.' + interface + '.proto=none');
	cmd.push('uci set network.' + interface + '.device=zt' + interface);

	setVpnFirewall(cmd, interface, getValue('vpn_zerotier_zone_input'), getValue('vpn_zerotier_lanto'));

	if (getValue('vpn_zerotier_button')) {
		cmd.push('uci set easyconfig.vpn=button');
		cmd.push('uci set easyconfig.vpn.interface=zerotier');
	} else {
		cmd.push('T=$(uci -q get easyconfig.vpn.interface)');
		cmd.push('if [ "x$T" = "xzerotier" ]; then');
		cmd.push(' uci -q del easyconfig.vpn.interface');
		cmd.push('fi');
	}

	switch (parseInt(getValue('vpn_zerotier_auto'))) {
		case 0:
			cmd.push('uci set zerotier.global.enabled=0');
			cmd.push('uci -q del zerotier.global.trigger');
			break;
		case 1:
			cmd.push('uci set zerotier.global.enabled=1');
			cmd.push('uci -q del zerotier.global.trigger');
			break;
		case 2:
			cmd.push('uci set zerotier.global.enabled=0');
			cmd.push('uci set zerotier.global.trigger=wan');
			break;
	}

	cmd.push('uci commit');
	cmd.push('ubus call network reload');
	cmd.push('/etc/init.d/zerotier restart');

	execute(cmd, showvpn);
}

function setVpnFirewall(cmd, interface, inputpolicy, lanto) {
	cmd.push('uci set firewall.' + interface + '=zone');
	cmd.push('uci set firewall.' + interface + '.name=' + interface);
	cmd.push('uci -q del firewall.' + interface + '.network');
	cmd.push('uci add_list firewall.' + interface + '.network=' + interface);
	switch (inputpolicy) {
		case 'a':
			cmd.push('uci set firewall.' + interface + '.input=ACCEPT');
			break;
		case 'd':
			cmd.push('uci set firewall.' + interface + '.input=DROP');
			break;
		default:
			cmd.push('uci set firewall.' + interface + '.input=REJECT');
	}
	cmd.push('uci set firewall.' + interface + '.output=ACCEPT');
	cmd.push('uci set firewall.' + interface + '.forward=REJECT');
	if (lanto) {
		cmd.push('uci set firewall.' + interface + '.masq=1');
		cmd.push('uci set firewall.' + interface + '.mtu_fix=1');
		cmd.push('uci set firewall.f1' + interface + '=forwarding');
		cmd.push('uci set firewall.f1' + interface + '.src=lan');
		cmd.push('uci set firewall.f1' + interface + '.dest=' + interface);
		cmd.push('uci set firewall.f2' + interface + '=forwarding');
		cmd.push('uci set firewall.f2' + interface + '.dest=lan');
		cmd.push('uci set firewall.f2' + interface + '.src=' + interface);
	} else {
		cmd.push('uci -q del firewall.' + interface + '.masq');
		cmd.push('uci -q del firewall.' + interface + '.mtu_fix');
		cmd.push('uci -q del firewall.f1' + interface);
		cmd.push('uci -q del firewall.f2' + interface);
	}
}

function setVpnTrigger(cmd, interface, triggertype) {
	switch (parseInt(triggertype)) {
		case 0:
			cmd.push('uci set network.' + interface + '.auto=0');
			cmd.push('uci -q del network.' + interface + '.trigger');
			cmd.push('uci commit');
			cmd.push('ubus call network reload');
			cmd.push('ifdown ' + interface );
			break;
		case 1:
			cmd.push('uci -q del network.' + interface + '.auto');
			cmd.push('uci -q del network.' + interface + '.trigger');
			cmd.push('uci commit');
			cmd.push('ubus call network reload');
			cmd.push('ifup ' + interface );
			break;
		case 2:
			cmd.push('uci set network.' + interface + '.auto=0');
			cmd.push('uci set network.' + interface + '.trigger=wan');
			cmd.push('uci commit');
			cmd.push('ubus call network reload');
			cmd.push('ifdown ' + interface );
			break;
	}
}

/*****************************************************************************/

function showgeolocation() {
	ubus_call('easyconfig', 'geolocation', {}, function(data) {
		if (data.status == 'success') {
			var html = '';
			html += createRowForModal('Twoje IP', (data.query ? data.query : '-'));
			html += createRowForModal('ISP', (data.isp ? data.isp : '-'));
			html += createRowForModal('Miasto', (data.city ? data.city : '-'));
			html += createRowForModal('Region', (data.regionName ? data.regionName : '-'));
			html += createRowForModal('Kraj', (data.country ? data.country : '-'));
			showMsg(html, false);
		} else {
			showMsg('Błąd odczytu lokalizacji', true);
		}
	});
}

/*****************************************************************************/

var adblock_lists;

function showadblock() {
	ubus_call('easyconfig', 'adblock', {}, function(data) {
		if (config.services.adblock) {
			setDisplay('btn_adblock_checkdomain', true, 'inline-block');
			setDisplay('div_adblock_adblock', true);
			var tmp = (data.domains == '' ? '-' : data.domains);
			if (data.domains == '0') {
				if (data.status == 'running') { tmp += ' (trwa uruchamianie)'; }
			}
			setValue('adblock_domains', tmp);
			setValue('adblock_enabled', data.enabled);
			setValue('adblock_forcedns', data.forcedns);

			adblock_lists = data.lists;
			var html = '';
			if (adblock_lists.length > 0) {
				html += '<h3 class="section">Źródła</h3>';
			}
			for (var i in adblock_lists) {
				html += '<div class="form-group" id="div_adblock_' + adblock_lists[i].section + '">';
				html += '<label for="adblock_' + adblock_lists[i].section + '" class="col-xs-4 col-sm-3 control-label">' + adblock_lists[i].section + '</label>';
				html += '<div class="col-xs-8 col-sm-9">';
				html += '<label class="switch">';
				html += '<input id="adblock_' + adblock_lists[i].section + '" type="checkbox">';
				html += '<div class="slider round"></div>';
				html += '</label>';
				if (adblock_lists[i].focus && adblock_lists[i].descurl) {
					html += '<span class="hidden-xs control-label labelleft">Kategoria: ' + adblock_lists[i].focus + ', wielkość: ' + adblock_lists[i].size + ', <a href="' + adblock_lists[i].descurl + '" class="click" target="_blank">opis &rarr;</a></span>';
					html += '<div class="visible-xs">Kategoria: ' + adblock_lists[i].focus + ', wielkość: ' + adblock_lists[i].size + ', <a href="' + adblock_lists[i].descurl + '" class="click" target="_blank">opis &rarr;</a></div>';
				} else {
					html += '<span class="hidden-xs control-label labelleft">Wielkość: ' + adblock_lists[i].size + '</span>';
				}
				html += '</div>';
				html += '</div>';
			}
			setValue('div_adblock_lists', html);
			setDisplay('div_adblock_lists', true);
			for (var i in adblock_lists) {
				setValue('adblock_' + adblock_lists[i].section, adblock_lists[i].enabled);
			}
		} else {
			setDisplay('btn_adblock_checkdomain', false);
			setDisplay('div_adblock_easyconfig', true);
			setValue('adblock_enabled_easyconfig', data.enabled);
			setValue('adblock_forcedns_easyconfig', data.forcedns);
		}

		html = '';
		var blocklist = data.blocklist;
		if (blocklist.length > 0) {
			for (var idx = 0; idx < blocklist.length; idx++) {
				html += '<div class="row">';
				html += '<div class="col-xs-9">' + blocklist[idx] + '</div>';
				html += '<div class="col-xs-3 text-right"><span class="click" title="usuń ' + blocklist[idx] + '" onclick="removefromblocklist(\'' + blocklist[idx] + '\');"><i data-feather="trash-2"></i></span></div>';
				html += '</div>';
			}
			html += '<hr>';
		}
		html += '<p>Liczba domen: ' + blocklist.length + '</p>';
		setValue('div_adblock_list_blocklist', html);

		html = '';
		var allowlist = data.allowlist;
		if (allowlist.length > 0) {
			for (var idx = 0; idx < allowlist.length; idx++) {
				html += '<div class="row">';
				html += '<div class="col-xs-9">' + allowlist[idx] + '</div>';
				html += '<div class="col-xs-3 text-right"><span class="click" title="usuń ' + allowlist[idx] + '" onclick="removefromallowlist(\'' + allowlist[idx] + '\');"><i data-feather="trash-2"></i></span></div>';
				html += '</div>';
			}
			html += '<hr>';
		}
		html += '<p>Liczba domen: ' + allowlist.length + '</p>';
		setValue('div_adblock_list_allowlist', html);

		showIcon();
	});
}

function saveadblock() {
	var cmd = [];

	cmd.push('uci set adblock.global.adb_enabled=' + (getValue('adblock_enabled') ? '1' : '0'));
	cmd.push('if [ -e /etc/adblock/adblock.feeds ]; then');
	cmd.push('uci -q del adblock.global.adb_feed');
	for (var idx in adblock_lists) {
		if (getValue('adblock_' + adblock_lists[idx].section)) {
			cmd.push('uci add_list adblock.global.adb_feed=' + adblock_lists[idx].section);
		}
	}
	cmd.push('else');
	cmd.push('uci -q del adblock.global.adb_sources');
	for (var idx in adblock_lists) {
		if (getValue('adblock_' + adblock_lists[idx].section)) {
			cmd.push('uci add_list adblock.global.adb_sources=' + adblock_lists[idx].section);
		}
	}
	cmd.push('fi');

	if (getValue('adblock_forcedns')) {
		cmd.push('uci set firewall.dns_53_redirect=redirect');
		cmd.push('uci set firewall.dns_53_redirect.name="Adblock DNS, port 53"');
		cmd.push('uci set firewall.dns_53_redirect.src=lan');
		cmd.push('uci set firewall.dns_53_redirect.proto="tcp udp"');
		cmd.push('uci set firewall.dns_53_redirect.src_dport=53');
		cmd.push('uci set firewall.dns_53_redirect.dest_port=53');
		cmd.push('uci set firewall.dns_53_redirect.target=DNAT');
		cmd.push('uci set firewall.dns_53_redirect.family=any');
	} else {
		cmd.push('uci -q del firewall.dns_53_redirect');
	}

	cmd.push('uci commit');
	cmd.push('/etc/init.d/firewall restart');
	cmd.push('/etc/init.d/adblock restart');

	execute(cmd, showadblock);
}

function saveadblock_easyconfig() {
	var cmd = [];

	if (getValue('adblock_forcedns_easyconfig')) {
		cmd.push('uci set firewall.dns_53_redirect=redirect');
		cmd.push('uci set firewall.dns_53_redirect.name="Adblock DNS, port 53"');
		cmd.push('uci set firewall.dns_53_redirect.src=lan');
		cmd.push('uci set firewall.dns_53_redirect.proto="tcp udp"');
		cmd.push('uci set firewall.dns_53_redirect.src_dport=53');
		cmd.push('uci set firewall.dns_53_redirect.dest_port=53');
		cmd.push('uci set firewall.dns_53_redirect.target=DNAT');
		cmd.push('uci set firewall.dns_53_redirect.family=any');
	} else {
		cmd.push('uci -q del firewall.dns_53_redirect');
	}
	cmd.push('uci commit');
	cmd.push('/etc/init.d/firewall restart');

	if (getValue('adblock_enabled_easyconfig')) {
		cmd.push('/etc/init.d/easyconfig_adblock enable');
		cmd.push('/etc/init.d/easyconfig_adblock start');
	} else {
		cmd.push('/etc/init.d/easyconfig_adblock disable');
		cmd.push('/etc/init.d/easyconfig_adblock stop');
	}

	execute(cmd, showadblock);
}

function checkdomain() {
	if (checkField('adblock_domain', validateHost)) { return; }

	if (!getValue('adblock_enabled')) {
		showMsg("Blokada domen jest wyłączona. Nie można sprawdzić domeny");
		return;
	}

	ubus_call('file', 'exec', { 'command': '/etc/init.d/adblock', 'params': [ config.services.adblock_searchcommand, getValue('adblock_domain') ] }, function(data) {
		if (data.stdout) {
			showMsg((data.stdout).replace(/\n/g,'<br>'));
		}
	});
}

function blocklistdomain() {
	if (checkField('adblock_domain', validateHost)) { return; }

	var domain = getValue('adblock_domain');

	var cmd = [];
	cmd.push('F=/etc/adblock/adblock.blocklist');
	cmd.push('mkdir -p $(dirname $F)');
	cmd.push('echo "' + domain + '" >> $F');
	if (config.services.adblock) {
		cmd.push('/etc/init.d/adblock restart');
	} else {
		if (getValue('adblock_enabled_easyconfig')) {
			cmd.push('/etc/init.d/easyconfig_adblock start');
		}
	}

	execute(cmd, function(){
		setValue('adblock_domain', '');
		showadblock();
	});
}

function removefromblocklist(domain) {
	setValue('dialog_val', domain);
	showDialog('Usunąć domenę "' + domain + '" z listy blokowanych?', 'Anuluj', 'Usuń', okremovefromblocklist);
}

function okremovefromblocklist() {
	var domain = getValue('dialog_val');

	var cmd = [];
	cmd.push('F=/etc/adblock/adblock.blocklist');
	cmd.push('sed -i "/^' + domain + '$/d" "$F"');
	if (config.services.adblock) {
		cmd.push('/etc/init.d/adblock restart');
	} else {
		if (getValue('adblock_enabled_easyconfig')) {
			cmd.push('/etc/init.d/easyconfig_adblock start');
		}
	}

	execute(cmd, showadblock);
}

function allowlistdomain() {
	if (checkField('adblock_domain', validateHost)) { return; }

	var domain = getValue('adblock_domain');

	var cmd = [];
	cmd.push('F=/etc/adblock/adblock.allowlist');
	cmd.push('mkdir -p $(dirname $F)');
	cmd.push('echo "' + domain + '" >> $F');
	if (config.services.adblock) {
		cmd.push('/etc/init.d/adblock restart');
	} else {
		if (getValue('adblock_enabled_easyconfig')) {
			cmd.push('/etc/init.d/easyconfig_adblock start');
		}
	}

	execute(cmd, function(){
		setValue('adblock_domain', '');
		showadblock();
	});
}

function removefromallowlist(domain) {
	setValue('dialog_val', domain);
	showDialog('Usunąć domenę "' + domain + '" z listy dozwolonych?', 'Anuluj', 'Usuń', okremovefromallowlist);
}

function okremovefromallowlist() {
	var domain = getValue('dialog_val');

	var cmd = [];
	cmd.push('F=/etc/adblock/adblock.allowlist');
	cmd.push('sed -i "/^' + domain + '$/d" "$F"');
	if (config.services.adblock) {
		cmd.push('/etc/init.d/adblock restart');
	} else {
		if (getValue('adblock_enabled_easyconfig')) {
			cmd.push('/etc/init.d/easyconfig_adblock start');
		}
	}

	execute(cmd, showadblock);
}

/*****************************************************************************/

function shownightmode() {
	ubus_call('easyconfig', 'nightmode', {}, function(data) {
		setValue('nightmode_led_auto_enabled', data.enabled);
		setValue('nightmode_led_auto_latitude', data.latitude);
		setValue('nightmode_led_auto_longitude', data.longitude);
		if (data.sunrise) {
			setValue('nightmode_led_auto_note', 'wschód słońca: ' + data.sunrise + ', zachód: ' + data.sunset);
		} else {
			setValue('nightmode_led_auto_note', '');
		}
	});
}

function savenightmode() {
	if (checkField('nightmode_led_auto_latitude', validateFloat)) {return;}
	if (checkField('nightmode_led_auto_longitude', validateFloat)) {return;}

	var cmd = [];
	cmd.push('uci set easyconfig.global=easyconfig');
	cmd.push('uci set easyconfig.global.latitude="' + getValue("nightmode_led_auto_latitude") + '"');
	cmd.push('uci set easyconfig.global.longitude="' + getValue("nightmode_led_auto_longitude") + '"');
	cmd.push('uci commit');
	cmd.push('touch /etc/crontabs/root');
	cmd.push('sed -i "/easyconfig_nightmode/d" /etc/crontabs/root');
	if (getValue("nightmode_led_auto_enabled")) {
		cmd.push('echo "1 0 * * * /usr/bin/easyconfig_nightmode.sh" >> /etc/crontabs/root');
		cmd.push('/usr/bin/easyconfig_nightmode.sh >/dev/null 2>&1');
	} else {
		cmd.push('killall sunwait >/dev/null 2>&1');
		cmd.push('ubus call easyconfig leds \'{"action":"on"}\' >/dev/null');
	}
	cmd.push('/etc/init.d/cron restart');

	execute(cmd, shownightmode);
}

function btn_nightmode_wifi_on() {
	var cmd = ['wifi up'];

	execute(cmd, function() {});
}

function btn_nightmode_wifi_off() {
	var cmd = ['wifi down'];

	execute(cmd, function() {});
}

function btn_nightmode_wifi_scheduler() {
	setValue('cron_title', 'Harmonogram wyłączenia Wi-Fi');
	setValue('cron_off_info', 'Wi-Fi wyłączone');
	cron_display('wifi', btn_nightmode_wifi_setcron);
}

function btn_nightmode_wifi_setcron() {
	var timetable = cron_encode();
	if (timetable == '7F7F7F7F7F7F7F7F7F7F7F7F7F7F7F7F7F7F7F7F7F7F7F7F') {
		setValue('dialog_val', timetable);
		showDialog('Zaznaczono całkowite wyłączenie Wi-Fi<br><br>Wybierz "Wyłącz" żeby usunąć harmonogram i wyłączyć Wi-Fi lub "Anuluj" aby zignorować zmiany.', 'Anuluj', 'Wyłącz', okbtn_nightmode_wifi_off);
	} else {
		var cmd = [];
		cmd.push('easyconfig_cron_helper.sh set wifi ' + timetable);
		if (cron_check()) {
			cmd.push('[ -n "$(iw dev)" ] && wifi down');
		} else {
			cmd.push('[ -z "$(iw dev)" ] && wifi up');
		}
		execute(cmd, function() {});
	}
}

function okbtn_nightmode_wifi_off() {
	var cmd = [];
	for (var idx = 0, n = config.wlan_devices.length; idx < n; idx++) {
		cmd.push('uci -q set wireless.' + config.wlan_devices[idx] + '.disabled=1')
	}
	cmd.push('uci commit wireless')
	cmd.push('wifi down')
	cmd.push('easyconfig_cron_helper.sh set wifi ' + getValue('dialog_val'));
	execute(cmd, function() {});
}

function btn_nightmode_leds_on() {
	ubus_call('easyconfig', 'leds', { 'action': 'on' }, function(data) {});
}

function btn_nightmode_leds_off() {
	ubus_call('easyconfig', 'leds', { 'action': 'off'}, function(data) {});
}

function btn_nightmode_getlocation() {
	ubus_call('easyconfig', 'geolocation', {}, function(data) {
		if (data.status == 'success') {
			setValue('nightmode_led_auto_latitude', data.lat ? data.lat : '');
			setValue('nightmode_led_auto_longitude', data.lon ? data.lon : '');
		} else {
			showMsg('Błąd odczytu lokalizacji', true);
		}
	});
}

function btn_nightmode_getlocationfromgps() {
	ubus_call('gps', 'info', {}, function(data) {
		if (typeof data.age === 'undefined') {
			showMsg('Błąd odczytu lokalizacji', true);
		} else {
			setValue('nightmode_led_auto_latitude', data.latitude);
			setValue('nightmode_led_auto_longitude', data.longitude);
		}
	});
}

/*****************************************************************************/

function getDD2DMS(dms, type) {
	var sign = 1, Abs = 0;
	var degrees, minutes, secounds, direction;

	if (dms < 0) { sign = -1; }
	Abs = Math.abs(Math.round(dms * 1000000.));
	if (type == "lat" && Abs > (90 * 1000000)) {
		return false;
	} else if (type == "lon" && Abs > (180 * 1000000)) {
		return false;
	}

	degrees = Math.floor(Abs / 1000000);
	minutes = Math.floor(((Abs/1000000) - degrees) * 60);
	secounds = ( Math.floor((( ((Abs/1000000) - degrees) * 60) - minutes) * 100000) *60/100000 ).toFixed();
	degrees = degrees * sign;
	if (type == 'lat') direction = degrees < 0 ? 'S' : 'N';
	if (type == 'lon') direction = degrees < 0 ? 'W' : 'E';
	return (degrees * sign) + 'º' + lz(minutes) + "'" + lz(secounds) + "'' " + direction;
}

var gpsID = null;
var map = null;
function readgps() {
	var marker = null;
	var first = true;

	if (map) {
		map.eachLayer(function (layer) {
			if (layer.options.alt) {
				if (layer.options.alt == 'Marker') {
					map.removeLayer(layer);
				}
			}
		});
	}

	if (gpsID) { clearInterval(gpsID); }
	gpsID = setInterval(function() {
		var e = document.getElementById('gps_fixtime');
		if (!e || e.offsetParent === null) {
			clearInterval(gpsID);
			return;
		}
		ubus_call_nomsg('gps', 'info', {}, function(data) {
			if (typeof data.age === 'undefined') {
				setValue('gps_fixtime', 'brak sygnału GPS');
				setValue('gps_latitude', '-');
				setValue('gps_latitudedms', '-');
				setValue('gps_longitude', '-');
				setValue('gps_longitudedms', '-');
				setValue('gps_elevation', '-');
				setValue('gps_course', '-');
				setValue('gps_speed', '-');
				first = true;
			} else {
				var fixtime = formatDuration(data.age, true) + ' temu';
				if (data.age > 3) {
					fixtime += ' (' + formatDateTime(timestampToDate(Date.now()/1000 - data.age)) + ')';
				}
				setValue('gps_fixtime', fixtime);
				setValue('gps_latitude', data.latitude);
				setValue('gps_latitudedms', getDD2DMS(data.latitude, 'lat'));
				setValue('gps_longitude', data.longitude);
				setValue('gps_longitudedms', getDD2DMS(data.longitude, 'lon') );
				setValue('gps_elevation', data.elevation + ' m n.p.m.');

				var direction = '';
				if (data.course != '') {
					if (data.course >= 0 && data.course < 22.50) {direction = 'północ';}
					if (data.course >= 22.50 && data.course < 67.50) {direction = 'północny wschód';}
					if (data.course >= 67.50 && data.course < 112.50) {direction = 'wschód';}
					if (data.course >= 112.50 && data.course < 157.50) {direction = 'południowy wschód';}
					if (data.course >= 157.50 && data.course < 202.50) {direction = 'południe';}
					if (data.course >= 202.50 && data.course < 247.50) {direction = 'południowy zachód';}
					if (data.course >= 247.50 && data.course < 337.50) {direction = 'północny zachód';}
					if (data.course >= 337.50 && data.course <= 360) {direction = 'północ';}
				}
				setValue('gps_course', data.course == '' ? '-' : data.course + 'º' + (direction == '' ? '' : ' (' + direction + ')'));
				var speed = '-';
				if (data.speed != '') {
					if (parseFloat(data.speed) < 6.0) {
						speed = parseFloat(data.speed * 1000 / 3600).toFixed(2) + ' m/s';
					} else {
						speed = data.speed + ' km/h';
					}
				}
				setValue('gps_speed', speed);

				if (map) {
					if (marker !== null) {
						map.removeLayer(marker);
					}
					marker = L.marker([data.latitude, data.longitude]).addTo(map);
					map.setView([data.latitude, data.longitude]);
					if (first) {
						map.setZoom(16);
						first = false;
					}
				}
			}
		});
	}, 1000);
}

function showgps() {
	var url = 'https://unpkg.com/leaflet@1.9.4/dist';
	if (!Boolean(document.querySelector('script[src="' + url + '/leaflet.js"]'))) {
		var css = document.createElement('link');
		css.rel = 'stylesheet';
		css.type = 'text/css';
		css.href = url + '/leaflet.css';
		document.getElementsByTagName("head")[0].appendChild(css);

		var script = document.createElement('script');
		script.type = 'text/javascript';
		script.src = url + '/leaflet.js';
		document.getElementsByTagName("head")[0].appendChild(script);

		script.onload = function() {
			map = L.map('gps_map').setView([52.114339, 19.423672], 6);
			L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
				attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
			}).addTo(map);
		}
	}
	readgps();
}

/*****************************************************************************/

function showwol() {
	ubus_call('uci', 'get', { config: 'easyconfig', type: 'wol' }, function(data) {
		var values = (data && data.values) ? data.values : {};
		var list = [];
		for (var name in values) {
			if (!values.hasOwnProperty(name)) continue;
			list.push({
				section: values[name]['.name'],
				description: values[name].description || '',
				mac: values[name].mac || '',
				broadcast: parseInt(values[name].broadcast) || 0,
				button: parseInt(values[name].button) || 0
			});
		}
		var sorted = sortJSON(list, 'description', 'asc');
		if (sorted.length > 0) {
			var html = '<div class="row space">';
			html += '<div class="col-xs-6">Opis</div>';
			html += '<div class="col-xs-4">Adres MAC</div>';
			html += '<div class="col-xs-2 labelright">Wybudzanie</div>';
			html += '</div>';
			for (var idx = 0; idx < sorted.length; idx++) {
				html += '<hr><div class="row space">';
				html += '<div class="col-xs-6 click" onclick="woldetails(\'' + jsonEncode(sorted[idx]) + '\')">' + (sorted[idx].description == '' ? sorted[idx].mac : escapeHTML(sorted[idx].description)) + '</div>';
				html += '<div class="col-xs-4">' + sorted[idx].mac + '</div>';
				html += '<div class="col-xs-2 labelright"><span class="click" onclick="wolwakeup(\'' + sorted[idx].section + '\');" title="wybudź"><i data-feather="power"></i></span></div>';
				html += '</div>';
			}
			setValue('div_wol_content', html);
			showIcon();
			document.getElementById('btn_wol_wakeupall').disabled = false;
		} else {
			setValue('div_wol_content', '<div class="alert alert-warning">Brak urządzeń do wybudzenia</div>');
			document.getElementById('btn_wol_wakeupall').disabled = true;
		}
	});
}

function woldetails(data) {
	var json = {};
	try {
		json = jsonDecode(data);
	} catch (e) {
		json.section = '';
		json.description = '';
		json.mac = '';
		json.broadcast = 0;
		json.button = 0;
	}
	showError('wol_error', '', '');
	setValue('wol_section', json.section);
	setValue('wol_description', json.description);
	setValue('wol_mac', json.mac);
	setValue('wol_broadcast', json.broadcast);
	setDisplay('div_wol_button', config.button.code != '');
	setValue('wol_button', json.button);
	setDisplay('div_wol_details', true);
}

function savewol() {
	var cmd = [];

	showError('wol_error', '', '');
	var mac = getValue('wol_mac');
	if (validateMAC(mac) != 0) {
		showError('wol_error', 'wol_mac', 'Błąd w polu ' + getLabelText('wol_mac'));
		return;
	}

	cancelwol();

	var section = getValue('wol_section');
	if (section == '') {
		cmd.push('uci add easyconfig wol');
		section = '@wol[-1]';
	}
	cmd.push('uci set easyconfig.' + section + '.description="' + escapeShell(getValue('wol_description')) + '"');
	cmd.push('uci set easyconfig.' + section + '.mac="' + mac + '"');
	cmd.push('uci set easyconfig.' + section + '.broadcast=' + (getValue('wol_broadcast') ? '1' : '0'));
	if (config.button.code != '') {
		cmd.push('uci set easyconfig.' + section + '.button=' + (getValue('wol_button') ? '1' : '0'));
	} else {
		cmd.push('uci set easyconfig.' + section + '.button=0');
	}
	cmd.push('uci commit');
	execute(cmd, showwol);
}

function cancelwol() {
	setDisplay('div_wol_details', false);
}

function removewol() {
	cancelwol();
	setValue('dialog_val', getValue('wol_section'));
	showDialog('Usunąć Wake on LAN dla "' + getValue('wol_mac') + '"?<br><br>' + getValue('wol_description'), 'Anuluj', 'Usuń', okremovewol);
}

function okremovewol() {
	var cmd = [];
	cmd.push('uci -q del easyconfig.' + getValue('dialog_val'));
	cmd.push('uci commit');
	execute(cmd, showwol);
}

function wolwakeupfromdetails() {
	var section = getValue('wol_section');
	if (section != '') { wolwakeup(section); }
}

function wolwakeup(section) {
	if (section == '') { section = 'all'; }
	ubus_call('easyconfig', 'wolwakeup', { 'section': section }, function(data) {});
}

/*****************************************************************************/

function subnet2Mask(subnet) {
	return subnet
		.split('.')
		.reduce((nbb, byte) => (
			[...Array(8).reverse().keys()]
				.reduce((nb, i) => (nb + ((byte >> i) & 1)), nbb)), 0)
}

function shownetworks() {
	ubus_call('easyconfig', 'networks', {}, function(data) {
		var ports;
		if (data.ports_mapping.length > 0) {
			data.ports.forEach(e => {
				var found = data.ports_mapping.find(p => p.port === e.port);
				e.id = found ? found.id : 0;
			});
			ports = sortJSON(data.ports, 'id', 'asc');
		} else {
			ports = naturalSortJSON(data.ports, 'port');
		}
		portsmapping = data.ports_mapping;
		var ipaddrs = [];
		var has_wireless = config.wlan_devices.length;

		var sorted = sortJSON(data.networks, 'description', 'asc');
		if (sorted.length > 0) {
			var html = '<div class="row space">';
			html += '<div class="col-xs-5">Opis</div>';
			if (has_wireless) {
				html += '<div class="hidden-xs col-xs-3">Klientów bezprzewodowych</div>';
				html += '<div class="visible-xs col-xs-3">Klientów bezprzew.</div>';
			}
			html += '<div class="hidden-xs col-xs-3">Klientów przewodowych</div>';
			html += '<div class="visible-xs col-xs-3">Klientów przew.</div>';
			html += '<div class="col-xs-1"></div>';
			html += '</div>';
			for (var idx = 0; idx < sorted.length; idx++) {
				ipaddrs.push({ipaddr: sorted[idx].ipaddr, section: sorted[idx].section, description: sorted[idx].description});
			}
			for (var idx = 0; idx < sorted.length; idx++) {
				sorted[idx].ipaddrs = ipaddrs;
				sorted[idx].ports = ports;
				if (sorted[idx].description == '') {
					sorted[idx].description = sorted[idx].section;
				}
				html += '<hr><div class="row space">';
				html += '<div class="col-xs-5 click" onclick="networkdetails(\'' + jsonEncode(sorted[idx]) + '\')">' + escapeHTML(sorted[idx].description) + '</div>';
				if (has_wireless) {
					if (sorted[idx].wlan_clients == 0) {
						html += '<div class="col-xs-3">0</div>';
					} else {
						html += '<div class="col-xs-3"><a href="#" class="click" onclick="btn_pages(\'clients\'); return false;">' + sorted[idx].wlan_clients + ' &rarr;</a></div>';
					}
				}
				if (sorted[idx].lan_clients == 0) {
					html += '<div class="col-xs-3">0</div>';
				} else {
					html += '<div class="col-xs-3"><a href="#" class="click" onclick="btn_pages(\'clients\'); return false;">' + sorted[idx].lan_clients + ' &rarr;</a></div>';
				}
				if (has_wireless) {
					html += '<div class="col-xs-1 labelright"><span class="click" onclick="networkswifitoggle(\'' + sorted[idx].section + '\');" title="zmień stan Wi-Fi"><i data-feather="toggle"></i></span></div>';
				}
				html += '</div>';
			}
			setValue('div_networks_content', html);
			showIcon();
		} else {
			setValue('div_networks_content', '<div class="alert alert-warning">Brak sieci dodatkowych</div>');
		}

		var newnetwork = {};
		newnetwork['ports'] = ports;
		newnetwork['section'] = '';
		newnetwork['description'] = '';
		newnetwork['proto'] = 'static';
		newnetwork['ipaddr'] = '172.16.0.1';
		newnetwork['ipaddrs'] = ipaddrs;
		newnetwork['netmask'] = '255.255.255.0';
		newnetwork['device'] = '';
		newnetwork['bridge'] = '';
		newnetwork['zone'] = '';
		newnetwork['forwarding'] = [];
		newnetwork['dhcp'] = 1;
		newnetwork['wireless'] = [];
		newnetwork['wire'] = [];
		var radios = config.wlan_devices;
		for (var i = 0; i < radios.length; i++) {
			var obj = {};
			obj[radios[i]] = {};
			obj[radios[i]]['disabled'] = 1;
			obj[radios[i]]['ssid'] = '';
			obj[radios[i]]['encryption'] = 'psk2';
			obj[radios[i]]['key'] = '';
			obj[radios[i]]['isolate'] = 0;
			obj[radios[i]]['hidden'] = 0;
			obj[radios[i]]['macaddr'] = '';
			obj[radios[i]]['section'] = '';
			newnetwork['wireless'][i] = obj;
		}

		document.getElementById('btn_network_new').addEventListener('click', function() {
			networkdetails(jsonEncode(newnetwork));
		});
	});
}

function networkswifitoggle(section) {
	var cmd = [];
	cmd.push('SECTIONS=$(uci -q show wireless | awk -F. \'/\\.network=\'\\\'\'\'' + section + '\'\'\\\'\'$/{print $2}\')');
	cmd.push('for SEC in $SECTIONS; do');
	cmd.push(' T1=1');
	cmd.push(' T2=$(uci -q get wireless.${SEC}.disabled)');
	cmd.push(' [ "x$T2" = "x1" ] && T1=0');
	cmd.push(' uci set wireless.${SEC}.disabled=$T1');
	cmd.push('done');
	cmd.push('if [ -n "$SECTIONS" ]; then');
	cmd.push(' uci commit wireless');
	cmd.push(' wifi reload');
	cmd.push('fi');
	execute(cmd, shownetworks);
}

function networkdetails(data) {
	var json = jsonDecode(data);

	setValue('network_data', data);
	showError('network_error', '', '');
	setValue('network_description', json.description);
	setValue('network_ipaddr', json.ipaddr);
	setValue('network_netmask', json.netmask);
	setValue('network_dhcp', json.dhcp);
	setValue('network_towan', json.forwarding != '');
	setValue('div_network_interfaces_content', '');

	var radios = config.wlan_devices;
	for (var i = 0; i < radios.length; i++) {
		var vap = null;
		(json.wireless).forEach(function(obj) {
			if (obj.hasOwnProperty(radios[i])) {
				vap = obj[radios[i]];
			}
		})
		if (!vap) {
			continue;
		}

		var html = ('<div>' + document.getElementById('div_network_wireless_template').innerHTML + '</div>').replaceAll('_idx', '_' + i);
		document.getElementById('div_network_interfaces_content').insertAdjacentHTML('beforeend', html);
		setDisplay('network_wlan_copy_link_' + i, i > 0, 'inline-block');
		setValue('network_radio_' + i, config[radios[i]].description);

		setValue('network_wlan_enabled_' + i, vap.disabled != 1);
		var msg = '';
		if (vap.radio_disabled == 1) {
			msg = 'UWAGA: interfejs radiowy jest wyłączony!';
		}
		setValue('div_network_wlan_enabled_desc1_' + i, msg);
		setValue('div_network_wlan_enabled_desc2_' + i, msg);
		setValue('network_wlan_ssid_' + i, vap.ssid);
		setEncryption('network_wlan_encryption_' + i, vap.is6, vap.encryption);
		setValue('network_wlan_key_' + i, vap.key);
		enableWlanEncryption('network_', vap.encryption, '_' + i);
		setValue('network_wlan_isolate_' + i, vap.isolate == 1);
		setValue('network_wlan_hidden_' + i, vap.hidden == 1);

		if (config.revision >= 20293 && (vap.macaddr === 'random' || vap.macaddr === '')) {
			setValue('network_wlan_macaddr_' + i, vap.macaddr === 'random');
			setDisplay('div_network_wlan_macaddr_' + i, true);
		} else {
			setDisplay('div_network_wlan_macaddr_' + i, false);
		}
	}
	setValue('network_wifitoggle', json.button);
	setDisplay('div_network_wifitoggle', (radios.length > 0) && (config.button.code != ''));

	var cnt = json.ports.length;
	if (cnt > 0) {
		var html = '<div>' + document.getElementById('div_network_wire_header_template').innerHTML + '</div>';
		document.getElementById('div_network_interfaces_content').insertAdjacentHTML('beforeend', html);
		setValue('network_port_cnt', cnt);
		for (var i = 0; i < cnt; i++) {
			html = ('<div>' + document.getElementById('div_network_wire_template').innerHTML + '</div>').replaceAll('_idx', '_' + i);
			document.getElementById('div_network_interfaces_content').insertAdjacentHTML('beforeend', html);
			setValue('network_port_data_' + i, jsonEncode(json.ports[i]));
			setValue('network_port_label_' + i, portLabel(json.ports[i].port));
			setValue('network_port_' + i, json.wire.indexOf(json.ports[i].port) > -1);
			var portForInternet = false;
			switch(config.wan_proto) {
				case 'static':
				case 'dhcp':
					if (json.ports[i].port == config.wan_ifname) {
						portForInternet = true;
					}
					break;
				case 'pppoe':
					if (json.ports[i].port == config.wan_device) {
						portForInternet = true;
					}
					break;
			}
			if (portForInternet) {
				json.ports[i].description = 'Internet';
				document.getElementById('network_port_' + i).disabled = true;
			}
			var description = json.ports[i].description == '' ? json.ports[i].network : escapeHTML(json.ports[i].description);
			if (description == 'lan') { description = 'Sieć lokalna'; }
			setValue('network_port_description_' + i, description);
		}
	}

	setDisplay('div_network_details', true);
}

function cancelnetwork() {
	setDisplay('div_network_details', false);
}

function removenetwork() {
	cancelnetwork();
	setValue('dialog_val', getValue('network_data'));
	showDialog('Usunąć sieć dodatkową "' + escapeHTML(getValue('network_description')) + '"?', 'Anuluj', 'Usuń', okremovenetwork);
}

function okremovenetwork() {
	var json = jsonDecode(getValue('dialog_val'));

	var cmd = [];
	if (json.section) {
		cmd.push('uci -q del network.' + json.section);
	}
	if (json.bridge) {
		for (var idx = 0; idx < json.ports.length; idx++) {
			if (json.ports[idx].bridge == json.bridge && config.lan_bridge_section) {
				cmd.push('uci -q del_list network.' + config.lan_bridge_section + '.ports=' + json.ports[idx].port);
				cmd.push('uci add_list network.' + config.lan_bridge_section + '.ports=' + json.ports[idx].port);
			}
		}
		cmd.push('uci -q del network.' + json.bridge);
	}
	cmd.push('uci -q del dhcp.' + json.section);
	if (json.zone) {
		cmd.push('uci -q del firewall.' + json.zone);
	}
	cmd.push('uci -q del firewall.' + json.section + '_dhcp');
	cmd.push('uci -q del firewall.' + json.section + '_dns');
	if (json.forwarding) {
		cmd.push('uci -q del firewall.' + json.forwarding);
	}
	for (var i = 0; i < json.wireless.length; i++) {
		for (var key in json.wireless[i]) {
			var t = json.wireless[i][key];
			if (t.section != '') {
				cmd.push('uci -q del wireless.' + t.section);
			}
		}
	}
	cmd.push('uci commit');
	cmd.push('reload_config');
	cmd.push('wifi');
	execute(cmd, shownetworks);
}

function savenetwork() {
	var cmd = [];

	showError('network_error', '', '');
	if (getValue('network_description') == '') {
		showError('network_error', 'network_description', 'Błąd w polu ' + getLabelText('network_description'));
		return;
	}
	var ipaddr = getValue('network_ipaddr');
	if (validateIP(ipaddr) != 0) {
		showError('network_error', 'network_ipaddr', 'Błąd w polu ' + getLabelText('network_ipaddr'));
		return;
	}
	cleanError('network_ipaddr');
	if (checkIpType(ipaddr, getValue('network_netmask')) != 1) {
		proofreadText(document.getElementById('network_ipaddr'), function(text){ return 0; }, 1);
		showError('network_error', 'network_ipaddr', 'Błąd w polu ' + getLabelText('network_ipaddr') + '<br><br>Adres IP jest spoza zakresu adresacji sieci');
		return;
	}

	var json = jsonDecode(getValue('network_data'));
	if (json.section == '') {
		json.section = getRandomString();
		cmd.push('uci set network.' + json.section + '=interface');
		json.device = 'br-' + json.section;
		cmd.push('uci add network device');
		json.bridge = '@device[-1]'
		cmd.push('uci set network.' + json.bridge + '.name=' + json.device);
		cmd.push('uci set network.' + json.bridge + '.type=bridge');
		cmd.push('uci set network.' + json.bridge + '.bridge_empty=1');
	}
	var usedinnetwork = '';
	if (config.lan_ipaddr == ipaddr) { usedinnetwork = 'Sieć lokalna'; }
	for (var idx = 0; idx < json.ipaddrs.length; idx++) {
		if (json.ipaddrs[idx].ipaddr == ipaddr && json.ipaddrs[idx].section != json.section) { usedinnetwork = json.ipaddrs[idx].description; }
	}
	if (usedinnetwork) {
		showError('network_error', 'network_ipaddr', 'Błąd w polu ' + getLabelText('network_ipaddr') + '<br><br>adres jest już wykorzystywany w sieci "' + escapeHTML(usedinnetwork) + '"');
		return;
	}

	cmd.push('uci set network.' + json.section + '.description="' + escapeShell(getValue('network_description')) + '"');
	cmd.push('uci set network.' + json.section + '.proto=static');
	cmd.push('uci set network.' + json.section + '.device=' + json.device);
	if (json.bridge != '') {
		cmd.push('uci set network.' + json.bridge + '.name=' + json.device);
	}
	if (config.cidrnotation) {
		cmd.push('uci -q del network.' + json.section + '.ipaddr');
		cmd.push('uci add_list network.' + json.section + '.ipaddr="' + ipaddr + '/' + maskToCidr(getValue('network_netmask')) + '"');
	} else {
		cmd.push('uci set network.' + json.section + '.ipaddr=' + ipaddr);
		cmd.push('uci set network.' + json.section + '.netmask=' + getValue('network_netmask'));
	}
	cmd.push('uci set dhcp.' + json.section + '=dhcp');
	cmd.push('uci set dhcp.' + json.section + '.interface=' + json.section);
	if (getValue('network_dhcp')) {
		cmd.push('uci set dhcp.' + json.section + '.start=100');
		cmd.push('uci set dhcp.' + json.section + '.limit=150');
		cmd.push('uci set dhcp.' + json.section + '.leasetime=2h');
	} else {
		cmd.push('uci -q del dhcp.' + json.section + '.start');
		cmd.push('uci -q del dhcp.' + json.section + '.limit');
		cmd.push('uci -q del dhcp.' + json.section + '.leasetime');
		cmd.push('uci set dhcp.' + json.section + '.ignore=1');
	}
	if (json.zone == '') {
		cmd.push('uci add firewall zone');
		json.zone = '@zone[-1]';
	}
	cmd.push('uci set firewall.' + json.zone + '.name=' + json.section);
	cmd.push('uci -q del_list firewall.' + json.zone + '.network=' + json.section);
	cmd.push('uci add_list firewall.' + json.zone + '.network=' + json.section);
	cmd.push('uci set firewall.' + json.zone + '.input=REJECT');
	cmd.push('uci set firewall.' + json.zone + '.output=ACCEPT');
	cmd.push('uci set firewall.' + json.zone + '.forward=REJECT');

	cmd.push('uci set firewall.' + json.section + '_dhcp=rule');
	cmd.push('uci set firewall.' + json.section + '_dhcp.name="' + json.section + ' DHCP, ports 67-68"');
	cmd.push('uci set firewall.' + json.section + '_dhcp.src=' + json.section);
	cmd.push('uci set firewall.' + json.section + '_dhcp.proto=udp');
	cmd.push('uci set firewall.' + json.section + '_dhcp.src_port=67-68');
	cmd.push('uci set firewall.' + json.section + '_dhcp.dest_port=67-68');
	cmd.push('uci set firewall.' + json.section + '_dhcp.target=ACCEPT');
	cmd.push('uci set firewall.' + json.section + '_dhcp.family=ipv4');

	cmd.push('uci set firewall.' + json.section + '_dns=rule');
	cmd.push('uci set firewall.' + json.section + '_dns.name="' + json.section + ' DNS, port 53"');
	cmd.push('uci set firewall.' + json.section + '_dns.src=' + json.section);
	cmd.push('uci set firewall.' + json.section + '_dns.dest_port=53');
	cmd.push('uci set firewall.' + json.section + '_dns.target=ACCEPT');
	cmd.push('uci set firewall.' + json.section + '_dns.family=ipv4');
	cmd.push('uci set firewall.' + json.section + '_dns.proto="tcp udp"');

	if (json.forwarding) {
		cmd.push('uci -q del firewall.' + json.forwarding);
	}
	if (getValue('network_towan')) {
		cmd.push('uci add firewall forwarding');
		cmd.push('uci set firewall.@forwarding[-1].src=' + json.section);
		cmd.push('uci set firewall.@forwarding[-1].dest=wan');
	}

	// wlan
	var wlan_restart_required = false;

	var radios = config.wlan_devices;
	for (var i = 0; i < radios.length; i++) {
		var vap = null;
		(json.wireless).forEach(function(obj) {
			if (obj.hasOwnProperty(radios[i])) {
				vap = obj[radios[i]];
			}
		})
		if (!vap) {
			continue;
		}

		var section = vap.section;

		if (section == '') {
			wlan_restart_required = true;
			section = json.section + '_' + radios[i];
			cmd.push('uci set wireless.' + section + '=wifi-iface');
			cmd.push('uci set wireless.' + section + '.device=' + radios[i]);
			cmd.push('uci set wireless.' + section + '.mode=ap');
			cmd.push('uci set wireless.' + section + '.network=' + json.section);
		}

		var wlan_enabled = getValue('network_wlan_enabled_' + i);
		if (wlan_enabled) {
			if (vap.disabled == 1) {
				wlan_restart_required = true;
			}
			cmd.push('uci -q del wireless.' + section + '.disabled');
		} else {
			if (vap.disabled != 1) {
				wlan_restart_required = true;
			}
			cmd.push('uci set wireless.' + section + '.disabled=1');
		}

		var wlan_ssid = getValue('network_wlan_ssid_' + i);
		if (wlan_ssid == '') {
			showError('network_error', 'network_wlan_ssid_' + i, 'Błąd w polu ' + getLabelText('network_wlan_ssid_' + i) + ' dla ' + getValue('radio_' + i));
			return;
		}
		if (validateBytesLengthRange(wlan_ssid, 1, 32) != 0) {
			showError('network_error', 'network_wlan_ssid_' + i, 'Błąd w polu ' + getLabelText('network_wlan_ssid_' + i) + ' dla ' + getValue('radio_' + i) + '<br><br>Nazwa Wi-Fi nie może być dłuższa niż 32 bajty<br>Niektóre znaki (np. polskie litery lub emoji) zajmują więcej niż 1 bajt');
			return;
		}
		if (vap.ssid != wlan_ssid) {
			wlan_restart_required = true;
		}
		cmd.push('uci set wireless.' + section + '.ssid="' + escapeShell(wlan_ssid) + '"');
		var wlan_encryption = getValue('network_wlan_encryption_' + i);
		if (vap.encryption != wlan_encryption) {
			wlan_restart_required = true;
		}
		cmd.push('uci set wireless.' + section + '.encryption=' + wlan_encryption);

		var wlan_key = getValue('network_wlan_key_' + i);
		if (wlan_encryption != 'none') {
			if (wlan_key.length < 8) {
				showError('network_error', 'network_wlan_key_' + i, 'Błąd w polu ' + getLabelText('network_wlan_key_' + i) + ' dla ' + getValue('radio_' + i) + '<br><br>Hasło do Wi-Fi musi mieć co najmniej 8 znaków');
				return;
			}
		}
		if (vap.key != wlan_key) {
			wlan_restart_required = true;
		}
		cmd.push('uci set wireless.' + section + '.key="' + escapeShell(wlan_key) + '"');

		if (getValue('network_wlan_isolate_' + i)) {
			if (vap.isolate == 0) {
				wlan_restart_required = true;
			}
			cmd.push('uci set wireless.' + section + '.isolate=1');
		} else {
			if (vap.isolate != 0) {
				wlan_restart_required = true;
			}
			cmd.push('uci -q del wireless.' + section + '.isolate');
		}

		if (getValue('network_wlan_hidden_' + i)) {
			if (vap.hidden == 0) {
				wlan_restart_required = true;
			}
			cmd.push('uci set wireless.' + section + '.hidden=1');
		} else {
			if (vap.hidden != 0) {
				wlan_restart_required = true;
			}
			cmd.push('uci -q del wireless.' + section + '.hidden');
		}

		if (config.revision >= 20293 && (vap.macaddr === 'random' || vap.macaddr === '')) {
			if (getValue('network_wlan_macaddr_' + i)) {
				if (vap.macaddr != 'random') {
					wlan_restart_required = true;
				}
				cmd.push('uci set wireless.' + section + '.macaddr=random');
			} else {
				if (vap.macaddr == 'random') {
					wlan_restart_required = true;
				}
				cmd.push('uci -q del wireless.' + section + '.macaddr');
			}
		}
		if (config.button.code != '') {
			if (getValue('network_wifitoggle') == 1) {
				cmd.push('uci set wireless.' + section + '.button=1');
			} else {
				cmd.push('uci set wireless.' + section + '.button');
			}
		}
	}

	// lan
	var cnt = parseInt(getValue('network_port_cnt')) || 0;
	var portdata;
	for (var idx = 0; idx < cnt; idx++) {
		portdata = jsonDecode(getValue('network_port_data_' + idx));
		if (getValue('network_port_' + idx)) {
			cmd.push('uci -q del_list network.' + portdata.bridge + '.ports=' + portdata.port);
			cmd.push('uci add_list network.' + json.bridge + '.ports=' + portdata.port);
		} else {
			if (portdata.bridge == json.bridge) {
				cmd.push('uci -q del_list network.' + json.bridge + '.ports=' + portdata.port);
				if (config.lan_bridge_section) {
					cmd.push('uci -q del_list network.' + config.lan_bridge_section + '.ports=' + portdata.port);
					cmd.push('uci add_list network.' + config.lan_bridge_section + '.ports=' + portdata.port);
				}
			}
		}
	}
	if (cnt > 0 && config.lan_bridge_section) {
		cmd.push('uci set network.' + config.lan_bridge_section + '.bridge_empty=1');
	}

	cancelnetwork();

	cmd.push('uci commit');
	cmd.push('reload_config');
	if (wlan_restart_required) {
		cmd.push('wifi');
	}
	execute(cmd, shownetworks);
}
/*****************************************************************************/

function cron_cancel() {
	setDisplay('div_cron', false);
}

function cron_checkall() {
	for (var i = 0; i < 24; i++) {
		for (var j = 0; j < 7; j++) {
			document.getElementById('cront' + i + j).style.backgroundColor = '#337ab7';
		}
	}
}

function cron_uncheckall() {
	for (var i = 0; i < 24; i++) {
		for (var j = 0; j < 7; j++) {
			document.getElementById('cront' + i + j).style.backgroundColor = document.body.style.backgroundColor;
		}
	}
}

function cron_toggle(evt) {
	var e = evt.target;
	e.style.backgroundColor = (e.style.backgroundColor == document.getElementById('cron_off').style.backgroundColor) ? document.body.style.backgroundColor : '#337ab7';
}

function cron_display(action, onclickprimary) {
	var days = ['Poniedziałek', 'Wtorek', 'Środa', 'Czwartek', 'Piątek', 'Sobota', 'Niedziela'];

	var html = '';
	if (action == 'wifi') {
		var wifi_disabled = true;
		for (var idx = 0, n = config.wlan_devices.length; idx < n; idx++) {
			if (!config[config.wlan_devices[idx]].wlan_disabled) {
				wifi_disabled = false;
			}
		}
		if (wifi_disabled) {
			html += '<div class="alert alert-danger text-center">Wi-Fi jest wyłączone. Harmonogram nie będzie działał dopóki Wi-Fi nie zostanie włączone.</div>';
		}
	}

	html += '<table class="table"><tr><td>Dzień / Godzina</td><td>Po</td><td>Wt</td><td>Śr</td><td>Cz</td><td>Pi</td><td>So</td><td>Ni</td></tr>';
	for (var i = 0; i < 24; i++) {
		html += '<tr><td>' + i + '-' + (i + 1) + '</td>';
		for (var j = 0; j < 7; j++) {
			html += '<td id="cront' + i + j + '" title="' + days[j] + ', ' + i + ':00 - ' + i + ':59"></td>';
		}
		html += '</tr>';
	}
	html += '</table>';

	setValue('div_cron_scheduler', html);
	for (var i = 0; i < 24; i++) {
		for (var j = 0; j < 7; j++) {
			document.getElementById('cront' + i + j).addEventListener('click', cron_toggle);
		}
	}
	document.getElementById('cron_off').style.backgroundColor = '#337ab7';

	var e = document.getElementById('cron_btn_primary');
	e.onclick = function(){ cron_cancel(); onclickprimary(); }

	ubus_call('file', 'exec', { 'command': 'easyconfig_cron_helper.sh', 'params': [ 'get', 'wifi' ] }, function(data) {
		cron_decode(data.stdout);
		setDisplay('div_cron', true);
	});
}

function cron_decode(data) {
	var bc = document.getElementById('cron_off').style.backgroundColor;
	var code = [64,32,16,8,4,2,1];
	var hours = data.match(/.{1,2}/g);
	if (hours.length == 24) {
		for (var i = 0; i < 24; i++) {
			var t = parseInt(hours[i], 16);
			for (var j = 0; j < 7; j++) {
				if ((t & code[j]) == code[j]) {
					document.getElementById('cront' + i + j).style.backgroundColor = bc;
				}
			}
		}
	}
}

function cron_encode() {
	var bc = document.getElementById('cron_off').style.backgroundColor;
	var code = [64,32,16,8,4,2,1];
	var hex = '';
	for (var i = 0; i < 24; i++) {
		var sum = 0;
		for (var j = 0; j < 7; j++) {
			if (document.getElementById('cront' + i + j).style.backgroundColor == bc) {
				sum += code[j];
			}
		}
		hex += ('0' + (Number(sum).toString(16))).slice(-2).toUpperCase();
	}
	return hex;
}

function cron_check() {
	var now = new Date();
	var hour = now.getHours();
	var day = (now.getDay()) - 1;
	if (day == -1) { day = 6; }
	if (document.getElementById('cront' + hour + day).style.backgroundColor == document.getElementById('cron_off').style.backgroundColor) {
		return true;
	}
	return false;
}

/*****************************************************************************/

function diagnostics() {
	var info = '';
	var resok = '<span style="color:green">OK</span>';
	var resnotok = '<span style="color:red">źle</span>';
	var resunknown = '<span>nieznany</span>';
	ubus_call('network.interface.wan', 'status', {}, function(data) {
		if (data.up) {
			var hosts = [ '8.8.8.8' ];
			if (config.wan_dns[0]) { hosts.push(config.wan_dns[0]); }
			if (config.wan_dns[1]) { hosts.push(config.wan_dns[1]); }
			var hosts1 = [ 'google.com', 'facebook.com', 'x.com' ];
			hosts.push(...hosts1);
			ubus_call('file', 'exec', { 'command': '/usr/bin/pingraw', 'params': hosts }, function(data1) {
				var result;
				try {
					result = JSON.parse(data1.stdout);
				} catch (e) {
					showMsg(createRowForModal('Status połączenia z internetem', resunknown));
					return;
				}

				if (!Array.isArray(result)) {
					showMsg(createRowForModal('Status połączenia z internetem', resunknown));
					return;
				}

				info += createRowForModal('Status połączenia z internetem', resok);

				var hostObj = result.find(obj => obj.host === '8.8.8.8');
				var status = hostObj ? hostObj.status : undefined;
				info += createRowForModal('Działanie trasy domyślnej', status == 'success' ? resok : resnotok);

				hostObj = result.find(obj => obj.host === 'google.com');
				status = hostObj ? hostObj.status : undefined;
				info += createRowForModal('Działanie DNSów', status == 'success' ? resok : resnotok);

				if (config.wan_dns[0]) {
					hostObj = result.find(obj => obj.host === config.wan_dns[0]);
					status = hostObj ? hostObj.status : undefined;
					info += createRowForModal('Ping do DNS1 (' + config.wan_dns[0] + ')', status == 'success' ? resok + ', ' + hostObj.time_ms + ' ms' : resnotok);
				}

				if (config.wan_dns[1]) {
					hostObj = result.find(obj => obj.host === config.wan_dns[1]);
					status = hostObj ? hostObj.status : undefined;
					info += createRowForModal('Ping do DNS2 (' + config.wan_dns[1] + ')', status == 'success' ? resok + ', ' + hostObj.time_ms + ' ms' : resnotok);
				}

				info += '<hr>';

				hosts1.forEach(function(host2, index) {
					hostObj = result.find(obj => obj.host === host2);
					status = hostObj ? hostObj.status : undefined;
					info += createRowForModal('Ping do ' + host2, status == 'success' ? resok + ', ' + hostObj.time_ms + ' ms' : resnotok);
				});

				showMsg(info);
			})
		} else {
			showMsg(createRowForModal('Status połączenia z internetem', resnotok));
		}
	});
}
/*****************************************************************************/

function showsecurity() {
	ubus_call('easyconfig', 'security', {}, function(data) {
		setValue('security_data', jsonEncode(data));
		setValue('dropbear_enable', data.result.dropbear_enable == '1');
		setValue('dropbear_passwordauth', data.result.dropbear_passwordauth == 'on' || data.result.dropbear_passwordauth == '1');
		setValue('dropbear_port', data.result.dropbear_port);
		setValue('firewall_wanssh_port', data.result.firewall_wanssh_port);

		setValue('firewall_wanhttp_port', data.result.firewall_wanhttp_port);
		setValue('firewall_wanhttps_port', data.result.firewall_wanhttps_port);

		setValue('system_ttylogin', data.result.system_ttylogin == '1');
	});
}

function savesecurity() {
	var tmp = getValue('dropbear_port');
	if (validateNumericRange(tmp, 0, 65535) != 0) {
		showMsg('Błąd w polu ' + getLabelText('dropbear_port'), true);
		return;
	}

	var labels = [ 'firewall_wanssh_port', 'firewall_wanhttp_port', 'firewall_wanhttps_port' ];
	for (var idx = 0; idx < labels.length; idx++) {
		tmp = getValue(labels[idx]);
		if (tmp) {
			if (validateNumericRange(tmp, 0, 65535) != 0) {
				showMsg('Błąd w polu ' + getLabelText(labels[idx]), true);
				return;
			}
		} else {
			cleanError(labels[idx]);
		}
	}

	var pass1 = getValue('password1');
	var pass2 = getValue('password2');
	if (pass1 != '') {
		if (pass1 != pass2) {
			showMsg('Hasła nie są takie same!', true);
			return;
		}
	}

	var data = jsonDecode(getValue('security_data'));

	var cmd = [];
	if (pass1 != '') {
		cmd.push('(echo "' + escapeShell(pass1) + '"; sleep 1; echo "' + escapeShell(pass1) + '") | passwd root');
	}

	var dropbear_restart_required = false;
	var firewall_restart_required = false;

	var dsec = data.result.dropbear_section;
	if (dsec) {
		tmp = (getValue('dropbear_enable') ? '1' : '0');
		if (data.result.dropbear_enable != tmp) {
			cmd.push('uci set dropbear.' + dsec + '.enable=' + tmp);
			dropbear_restart_required = true;
		}
		tmp = (getValue('dropbear_passwordauth') ? 'on' : 'off');
		if (data.result.dropbear_passwordauth != tmp) {
			cmd.push('uci set dropbear.' + dsec + '.PasswordAuth=' + tmp);
			dropbear_restart_required = true;
		}
		tmp = getValue('dropbear_port');
		if (data.result.dropbear_port != tmp) {
			cmd.push('uci set dropbear.' + dsec + '.Port=' + tmp);
			if (data.result.firewall_wanssh_section) {
				cmd.push('uci set firewall.' + data.result.firewall_wanssh_section + '.dest_port=' + tmp);
				firewall_restart_required = true;
			}
			dropbear_restart_required = true;
		}
	}

	tmp = getValue('firewall_wanssh_port');
	if (!tmp && data.result.firewall_wanssh_section) {
		cmd.push('uci -q del firewall.' + data.result.firewall_wanssh_section);
		firewall_restart_required = true;
	}
	if (tmp && data.result.firewall_wanssh_port != tmp) {
		var section = data.result.firewall_wanssh_section;
		if (!section) {
			cmd.push('uci add firewall redirect');
			section = '@redirect[-1]';
			cmd.push('uci set firewall.' + section + '.name=wan_ssh');
			cmd.push('uci set firewall.' + section + '.enabled=1');
			cmd.push('uci set firewall.' + section + '.src=wan');
			cmd.push('uci add_list firewall.' + section + '.proto=tcp');
			cmd.push('uci set firewall.' + section + '.dest=lan');
		}
		cmd.push('uci set firewall.' + section + '.src_dport=' + tmp);
		cmd.push('uci set firewall.' + section + '.dest_port=' + getValue('dropbear_port'));
		firewall_restart_required = true;
	}

	tmp = getValue('firewall_wanhttp_port');
	if (!tmp && data.result.firewall_wanhttp_section) {
		cmd.push('uci -q del firewall.' + data.result.firewall_wanhttp_section);
		firewall_restart_required = true;
	}
	if (tmp && data.result.firewall_wanhttp_port != tmp) {
		var section = data.result.firewall_wanhttp_section;
		if (!section) {
			cmd.push('uci add firewall redirect');
			section = '@redirect[-1]';
			cmd.push('uci set firewall.' + section + '.name=wan_http');
			cmd.push('uci set firewall.' + section + '.enabled=1');
			cmd.push('uci set firewall.' + section + '.src=wan');
			cmd.push('uci add_list firewall.' + section + '.proto=tcp');
			cmd.push('uci set firewall.' + section + '.dest=lan');
		}
		cmd.push('uci set firewall.' + section + '.src_dport=' + tmp);
		cmd.push('uci set firewall.' + section + '.dest_port=' + data.result.uhttpd_listen_http);
		firewall_restart_required = true;
	}
	tmp = getValue('firewall_wanhttps_port');
	if (!tmp && data.result.firewall_wanhttps_section) {
		cmd.push('uci -q del firewall.' + data.result.firewall_wanhttps_section);
		firewall_restart_required = true;
	}
	if (tmp && data.result.firewall_wanhttps_port != tmp) {
		var section = data.result.firewall_wanhttps_section;
		if (!section) {
			cmd.push('uci add firewall redirect');
			section = '@redirect[-1]';
			cmd.push('uci set firewall.' + section + '.name=wan_https');
			cmd.push('uci set firewall.' + section + '.enabled=1');
			cmd.push('uci set firewall.' + section + '.src=wan');
			cmd.push('uci add_list firewall.' + section + '.proto=tcp');
			cmd.push('uci set firewall.' + section + '.dest=lan');
		}
		cmd.push('uci set firewall.' + section + '.src_dport=' + tmp);
		cmd.push('uci set firewall.' + section + '.dest_port=' + data.result.uhttpd_listen_https);
		firewall_restart_required = true;
	}

	tmp = (getValue('system_ttylogin') ? '1' : '0');
	if (data.result.system_ttylogin != tmp) {
		cmd.push('uci set system.@system[0].ttylogin=' + tmp);
		cmd.push('/etc/init.d/system restart');
	}

	if (dropbear_restart_required || firewall_restart_required) {
		cmd.push('uci commit');
	}
	if (dropbear_restart_required) {
		cmd.push('/etc/init.d/dropbear restart');
	}
	if (firewall_restart_required) {
		cmd.push('/etc/init.d/firewall restart');
	}

	execute(cmd, function() {
		cleanField('password1');
		cleanField('password2');
		if (pass1 == '12345678') { showError('div_securitymsg', '', '<strong>UWAGA!</strong> Wymagana jest zmiana domyślnego hasła do routera!'); }
		showsecurity();
	});
}

/*****************************************************************************/

function opennav() {
	document.getElementById("menu").style.width = '250px';
}

function closenav() {
	document.getElementById("menu").style.width = '0';
}

function btn_pages(page) {
	closenav();
	setDisplay('div_status', (page == 'status'));
	setDisplay('div_config', (page == 'config'));
	setDisplay('div_networks', (page == 'networks'));
	setDisplay('div_system', (page == 'system'));
	setDisplay('div_watchdog', (page == 'watchdog'));
	setDisplay('div_sitesurvey', (page == 'sitesurvey'));
	setDisplay('div_clients', (page == 'clients'));
	setDisplay('div_clientslogs', (page == 'clientslogs'));
	setDisplay('div_queries', (page == 'queries'));
	setDisplay('div_traffic', (page == 'traffic'));
	setDisplay('div_ussdsms', (page == 'ussdsms'));
	setDisplay('div_vpn', (page == 'vpn'));
	setDisplay('div_adblock', (page == 'adblock'));
	setDisplay('div_nightmode', (page == 'nightmode'));
	setDisplay('div_gps', (page == 'gps'));
	setDisplay('div_wol', (page == 'wol'));
	setDisplay('div_security', (page == 'security'));

	var clearId = null;
	function waitForData(callback) {
		clearId = window.setInterval(function() {
			if (config.services.hasModem) { callback(); }
		}, 100);
	}

	if (page == 'status') {
		showstatus();
		function readyDataStatus() {
			clearInterval(clearId);
			showModem();
		}
		waitForData(readyDataStatus);
	}

	if (page == 'config') {
		showconfig();
	}

	if (page == 'system') {
		showsystem();
		function readyDataSystem() {
			clearInterval(clearId);
			showModemInfo();
		}
		waitForData(readyDataSystem);
	}

	if (page == 'networks') {
		shownetworks();
	}

	if (page == 'watchdog') {
		showwatchdog();
	}

	if (page == 'sitesurvey') {
		showsitesurvey();
	}

	if (page == 'clients') {
		showclients();
	}

	if (page == 'clientslogs') {
		showclientslogs();
	}

	if (page == 'queries') {
		showqueries();
	}

	if (page == 'traffic') {
		showtraffic();
	}

	if (page == 'ussdsms') {
		readsms();
		readussdshortcuts();
	}

	if (page == 'vpn') {
		showvpn();
	}

	if (page == 'adblock') {
		showadblock();
	}

	if (page == 'nightmode') {
		shownightmode();
	}

	if (page == 'gps') {
		showgps();
	}

	if (page == 'wol') {
		showwol();
	}

	if (page == 'security') {
		showsecurity();
	}

	if (page == 'logout') {
		logout();
	}

	setCookie('easyconfig_page', page, currentSession.timeout);
}

window.onload = easyconfig_onload;

/*****************************************************************************/

var livegraph = {
	axisTop: 10,
	axisRight: 2,
	axisBottom: 20,

	getX: function (graph, tick) {
		return (((180 - (graph.time - tick) / 1000) * graph.width) / 180) + graph.axisLeft;
	},

	getY: function(graph, tick) {
		return (((graph.max - tick) * graph.height) / graph.max) + livegraph.axisTop;
	},

	plot: function (graph) {
		var ctx = graph.context;
		var data = graph.data;
		ctx.strokeStyle = '#c0c0c0';
		ctx.lineWidth = 0.5;
		ctx.beginPath();
		ctx.moveTo(graph.axisLeft, livegraph.axisTop);
		ctx.lineTo(graph.axisLeft + graph.width, livegraph.axisTop);
		ctx.lineTo(graph.axisLeft + graph.width, livegraph.axisTop + graph.height);
		ctx.lineTo(graph.axisLeft, livegraph.axisTop + graph.height);
		ctx.lineTo(graph.axisLeft, livegraph.axisTop);
		ctx.stroke();
		ctx.fillStyle = rgb2hex(getProperty('color'));
		var offset;
		if (graph.axisLeft > 10) {
			ctx.textAlign = 'right';
			offset = -5;
		} else {
			ctx.textAlign = 'left';
			offset = 5;
		}
		var t = bandwidth.showInBytes ? graph.max : graph.max * 8;
		var pow = parseInt(Math.floor(Math.log(t) / Math.log(1000)));
		for (var i = 1; i < 11; i++) {
			var y = livegraph.getY(graph, i * graph.max / 10);
			ctx.beginPath();
			ctx.moveTo(graph.axisLeft, y);
			ctx.lineTo(graph.axisLeft + graph.width, y);
			ctx.stroke();
			t = (convertToSpeed(i * graph.max / 10, pow)).split(' ');
			ctx.fillText(t[0], graph.axisLeft + offset, y + 5);
		}
		if (t[1]) {
			var m = (livegraph.getY(graph, 9 * graph.max / 10) - livegraph.getY(graph, graph.max)) / 2;
			ctx.fillText(t[1], graph.axisLeft + offset, livegraph.getY(graph, graph.max) + 5 + m);
		}

		var oldwidth = 0;
		ctx.textAlign = 'center';
		if (data.length > 0) {
			if (data[0].length > 0) {
				graph.time = data[0][data[0].length - 1][0];
			}
			for (var i = 0; i < data[0].length; i++) {
				var x = livegraph.getX(graph, data[0][i][0]);
				if (oldwidth < x) {
					ctx.beginPath();
					ctx.moveTo(x, livegraph.axisTop);
					ctx.lineTo(x, livegraph.axisTop + graph.height);
					ctx.stroke();
					var t = new Date(data[0][i][0]);
					var t1 = lz(t.getHours()) + ':' + lz(t.getMinutes()) + ':' + lz(t.getSeconds());
					ctx.fillText(t1, x, livegraph.axisTop + graph.height + 15);
					oldwidth = x + ctx.measureText(t1).width + 10;
				}
			}
		}
		for (var i = 0; i < (graph.legend).length; i++) {
			for (var j = 0; j < (graph.legend)[i].elements.length; j++) {
				document.getElementById((graph.legend)[i].elements[j]).style.color = (graph.legend)[i].color;
			}
		}

		function plot1(idx, fill) {
			var avg = 0;
			ctx.beginPath();
			var x = livegraph.getX(graph, data[idx][0][0]);
			var y = livegraph.getY(graph, data[idx][0][1]);
			if (fill) {
				ctx.moveTo(x, livegraph.axisTop + graph.height);
				ctx.lineTo(x, y);
			} else {
				ctx.moveTo(x, y);
			}
			for (var i = 1; i < data[idx].length; i++) {
				x = livegraph.getX(graph, data[idx][i][0]);
				y = livegraph.getY(graph, data[idx][i][1]);
				ctx.lineTo(x, y);
				if (bandwidth.showAvg) { avg += data[idx][i][1]; }
			}
			if (fill) {
				ctx.lineTo(x, livegraph.axisTop + graph.height);
				ctx.fill();
			} else {
				ctx.stroke();
				if (bandwidth.showAvg) {
					var val = avg / data[idx].length;
					y = livegraph.getY(graph, val);
					ctx.lineWidth = 0.8;
					ctx.beginPath();
					ctx.moveTo(graph.axisLeft, y)
					ctx.lineTo(graph.axisLeft + graph.width, y);
					ctx.stroke();
					t = convertToSpeed(val, pow).split(' ');

					var oldfillStyle = ctx.fillStyle;
					ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
					var textWidth = ctx.measureText(t[0]).width;
					if (ctx.textAlign == 'right') {
						ctx.fillRect(graph.axisLeft + offset - textWidth - 5, y + 5 - 15, textWidth + 10, 20);
					} else {
						ctx.fillRect(graph.axisLeft + offset - 5, y + 5 - 15, textWidth + 10, 20);
					}
					ctx.fillStyle = oldfillStyle;

					ctx.fillText(t[0], graph.axisLeft + offset, y + 5);
				}
			}
		}

		ctx.textAlign = (graph.axisLeft > 10) ? 'right' : 'left';
		ctx.lineWidth = 1.5;
		for (var i = 0; i < (graph.data).length; i++) {
			if (data[i].length == 0) { continue; }
			ctx.fillStyle = (graph.legend)[i].color;
			ctx.strokeStyle = ctx.fillStyle;
			ctx.globalAlpha = 0.2;
			plot1(i, true);
			ctx.globalAlpha = 1;
			plot1(i, false);
		}
	},

	draw: function (graph) {
		var canvas = document.getElementById(graph.element);
		if (canvas == null) {
			return;
		}

		var ctx = canvas.getContext('2d', { willReadFrequently: true });
		if (ctx == null) {
			return;
		}

		var positionInfo = document.getElementById('div_' + graph.element).getBoundingClientRect();
		canvas.width = positionInfo.width - 30;
		graph.axisLeft = (canvas.width > 400) ? 80 : 5;

		graph.width = canvas.width - livegraph.axisRight - graph.axisLeft;
		graph.height = canvas.height - livegraph.axisTop - livegraph.axisBottom;

		ctx.font = getProperty('font-size') + ' ' + getProperty('font-family');
		graph.context = ctx;

		graph.max = 1;
		for (var j = 0; j < (graph.data).length; j++) {
			for (var i = 0; i < (graph.data)[j].length; i++) {
				if ((graph.data)[j][i][1] > graph.max) { graph.max = (graph.data)[j][i][1]; }
			}
		}
		livegraph.plot(graph);
	}
};

var staticgraph = {
	axisTop: 4,
	axisRight: 40,
	axisBottom: 40,
	axisLeft: 40,

	getX: function (graph, tick) {
		return (((86400 - (graph.time - tick) / 1000) * graph.width) / 86400) + staticgraph.axisLeft;
	},

	getY: function(graph, tick) {
		return (((1 - tick) * graph.height)) + staticgraph.axisTop;
	},

	plot: function (graph) {
		var ctx = graph.context;
		var data = graph.data;
		ctx.strokeStyle = '#c0c0c0';
		ctx.lineWidth = 0.5;
		ctx.beginPath();
		ctx.moveTo(staticgraph.axisLeft, staticgraph.axisTop);
		ctx.lineTo(staticgraph.axisLeft + graph.width, staticgraph.axisTop);
		ctx.lineTo(staticgraph.axisLeft + graph.width, staticgraph.axisTop + graph.height);
		ctx.lineTo(staticgraph.axisLeft, staticgraph.axisTop + graph.height);
		ctx.lineTo(staticgraph.axisLeft, staticgraph.axisTop);
		ctx.stroke();
		ctx.fillStyle = rgb2hex(getProperty('color'));

		var oldwidth = 0;
		ctx.textAlign = 'center';
		if (data.length > 0) {
			if (data[0].length > 0) {
				graph.time = data[0][data[0].length - 1][0];
			}
			for (var i = 0; i < data[0].length; i++) {
				if (i == 0 && graph.ignorefirst) { continue; }
				var x = staticgraph.getX(graph, data[0][i][0]);
				if (oldwidth < x) {
					var t = new Date(data[0][i][0]);
					var t0 = t.getFullYear() + '-' + lz(t.getMonth() + 1) + '-' + lz(t.getDate());
					var t1 = lz(t.getHours()) + ':' + lz(t.getMinutes()) + ':' + lz(t.getSeconds());
					ctx.fillText(t0, x, staticgraph.axisTop + graph.height + 15);
					ctx.fillText(t1, x, staticgraph.axisTop + graph.height + 35);
					oldwidth = x + ctx.measureText(t0).width + 10;
				}
			}
		}

		function plot1(idx, fill) {
			ctx.beginPath();
			var x = staticgraph.getX(graph, data[idx][0][0]);
			var y = staticgraph.getY(graph, data[idx][0][1]);
			if (fill) {
				ctx.moveTo(x, staticgraph.axisTop + graph.height);
				ctx.lineTo(x, y);
			} else {
				if (graph.ignorefirst) {
					ctx.moveTo(x, y);
				} else {
					ctx.moveTo(x, staticgraph.axisTop + graph.height);
					ctx.lineTo(x, y);
				}
			}
			for (var i = 1; i < data[idx].length; i++) {
				x = staticgraph.getX(graph, data[idx][i][0]);
				y = staticgraph.getY(graph, data[idx][i][1]);
				ctx.lineTo(x, staticgraph.getY(graph, data[idx][i - 1][1]));
				ctx.lineTo(x, y);
			}
			if (fill) {
				ctx.lineTo(x, staticgraph.axisTop + graph.height);
				ctx.fill();
			} else {
				ctx.stroke();
			}
		}

		ctx.lineWidth = 1.5;
		for (var i = 0; i < (graph.data).length; i++) {
			if (data[i].length == 0) { continue; }
			ctx.fillStyle = (graph.legend)[i].color;
			ctx.strokeStyle = ctx.fillStyle;
			ctx.globalAlpha = 0.2;
			plot1(i, true);
			ctx.globalAlpha = 1;
			plot1(i, false);
		}
	},

	draw: function (graph) {
		var canvas = document.getElementById(graph.element);
		if (canvas == null) {
			return;
		}

		var ctx = canvas.getContext('2d', { willReadFrequently: true });
		if (ctx == null) {
			return;
		}

		var positionInfo = document.getElementById('div_' + graph.element).getBoundingClientRect();
		canvas.width = positionInfo.width - 30;

		graph.width = canvas.width - staticgraph.axisRight - staticgraph.axisLeft;
		graph.height = canvas.height - staticgraph.axisTop - staticgraph.axisBottom;

		ctx.font = getProperty('font-size') + ' ' + getProperty('font-family');
		graph.context = ctx;

		staticgraph.plot(graph);
	}
};

/*****************************************************************************/

var uploaded_config = '';

function upload_file(file) {
	setValue('upload_status', '-');
	setValue('upload_name', '-');
	setValue('upload_size', '-');
	uploaded_config = '';
	setElementEnabled('uploadfile_process', true, true);

	if (!file) { return; }

	setValue('upload_name', escapeHTML(file.name));
	setValue('upload_size', file.size < 1024 ? file.size + ' bajtów' : bytesToSize(file.size) + ' (' + file.size + ' bajtów)');

	if (file.size > 100 * 1024) {
		setValue('upload_status', 'Rozmiar pliku jest za duży');
		return;
	}

	var isTextType = file.type.startsWith('text/');
	var isTextExt = /\.(txt|conf|ovpn)$/i.test(file.name);

	if (!isTextType && !isTextExt) {
		setValue('upload_status', 'Plik nieznanego typu');
		return;
	}

	var reader = new FileReader();
	reader.onload = function(e) {
		var uploadcontent = e.target.result;
		if (isTextType || isTextExt) {
			var cleanedContent = uploadcontent.replace(/\r\n/g, '\n');
			var lines = cleanedContent.split('\n');
			var detectedvpn = '';
			var button = document.getElementById('uploadfile_process');

			if ((config.services.vpn).includes('openvpn')) {
				var hasclient = lines.some(line => line.toLowerCase().includes('client'));
				var hasremote = lines.some(line => line.toLowerCase().includes('remote'));
				var hasdev = lines.some(line => line.toLowerCase().includes('dev'));
				if (hasclient && hasremote && hasdev) {
					detectedvpn = 'openvpn';
					button.onclick = vpn_parse_openvpn;
				}
			}

			if ((config.services.vpn).includes('wireguard')) {
				var hasInterface = lines.some(line => line.toLowerCase().includes('[interface]'));
				var hasPeer = lines.some(line => line.toLowerCase().includes('[peer]'));
				if (hasInterface && hasPeer) {
					detectedvpn = 'wireguard';
					button.onclick = vpn_parse_wireguard;
				}
			}

			if (detectedvpn != '') {
				uploaded_config = cleanedContent;
				setValue('upload_status', 'Znaleziono konfigurację dla ' + vpntype(detectedvpn));
				setElementEnabled('uploadfile_process', true, false);
			} else {
				setValue('upload_status', 'Plik nie zawiera konfiguracji obsługiwanych typów VPN');
				button.onclick = null;
			}
		}
	};
	reader.readAsText(file);
}
