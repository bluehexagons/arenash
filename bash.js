var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, Promise, generator) {
    return new Promise(function (resolve, reject) {
        generator = generator.call(thisArg, _arguments);
        function cast(value) { return value instanceof Promise && value.constructor === Promise ? value : new Promise(function (resolve) { resolve(value); }); }
        function onfulfill(value) { try { step("next", value); } catch (e) { reject(e); } }
        function onreject(value) { try { step("throw", value); } catch (e) { reject(e); } }
        function step(verb, value) {
            var result = generator[verb](value);
            result.done ? resolve(result.value) : cast(result.value).then(onfulfill, onreject);
        }
        step("next", void 0);
    });
};
((global) => {
    'use strict';
    var Error;
    (function (Error) {
        Error[Error["eof"] = 0] = "eof";
        Error[Error["closed"] = 1] = "closed";
        Error[Error["unexpectedEof"] = 2] = "unexpectedEof";
        Error[Error["unexpectedToken"] = 3] = "unexpectedToken";
        Error[Error["unknownError"] = 4] = "unknownError";
        Error[Error["unknownToken"] = 5] = "unknownToken";
    })(Error || (Error = {}));
    global.BashError = Error;
    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    class ReadWriter {
        constructor() {
            this.buf = [];
            this.at = 0;
            this.err = null;
            this.resume = [];
        }
        wait() {
            return new Promise(resolve => {
                if (this.err !== null) {
                    resolve(this.err);
                    return;
                }
                this.resume.push(resolve);
            });
        }
        read() {
            return __awaiter(this, void 0, Promise, function* () {
                if (this.buf.length === 0) {
                    this.err = yield this.wait();
                }
                if (this.err !== null && this.buf.length === 0) {
                    return ['', this.err];
                }
                let s;
                if (this.at > 0) {
                    s = [this.buf.shift().substring(this.at) + this.buf.join(''), null];
                    this.at = 0;
                }
                else {
                    s = [this.buf.join(''), null];
                }
                this.buf.length = 0;
                return s;
            });
        }
        readChar() {
            return __awaiter(this, void 0, Promise, function* () {
                let err;
                while (this.buf.length === 0) {
                    err = yield this.wait();
                    if (err !== null) {
                        break;
                    }
                    while (this.buf.length > 0 && this.buf[0].length === 0) {
                        this.buf.shift();
                        this.at = 0;
                    }
                }
                if (err !== null && this.buf.length === 0) {
                    return ['', err];
                }
                let s = [this.buf[0][this.at], null];
                this.at++;
                if (this.at >= this.buf[0].length) {
                    this.at = 0;
                    this.buf.shift();
                }
                return s;
            });
        }
        peek() {
            return __awaiter(this, void 0, Promise, function* () {
                let err;
                while (this.buf.length === 0) {
                    err = yield this.wait();
                    if (err !== null) {
                        break;
                    }
                    while (this.buf.length > 0 && this.buf[0].length === 0) {
                        this.buf.shift();
                        this.at = 0;
                    }
                }
                if (err !== null && this.buf.length === 0) {
                    return ['', err];
                }
                let s = [this.buf[0][this.at], null];
                return s;
            });
        }
        write(s) {
            if (this.err !== null) {
                return this.err;
            }
            this.buf.push(s);
            while (this.resume.length > 0 && this.buf.length > 0) {
                this.resume.shift()(null);
            }
            return null;
        }
        readSync() {
            let s;
            if (this.at > 0) {
                s = [this.buf.shift().substring(this.at) + this.buf.join(''), this.err];
                this.at = 0;
            }
            else {
                s = [this.buf.join(''), this.err];
            }
            this.buf.length = 0;
            return s;
        }
        close() {
            if (this.err !== null) {
                return this.err;
            }
            while (this.resume.length > 0) {
                this.resume.pop()(Error.eof);
            }
            this.err = Error.eof;
            return null;
        }
        reset() {
            this.err = null;
            this.buf.length = 0;
            while (this.resume.length > 0) {
                this.resume.pop()(Error.eof);
            }
        }
    }
    global.ReadWriter = ReadWriter;
    class Scanner {
        constructor(r) {
            this.reader = r;
        }
        scan(test) {
            return __awaiter(this, void 0, Promise, function* () {
                let s = '';
                let c;
                let err;
                while ([c, err] = yield this.reader.peek(), err === null && test(c)) {
                    [c, err] = yield this.reader.readChar();
                    if (err !== null) {
                        return [s, err];
                    }
                    s += c;
                }
                return [s, err];
            });
        }
        peek() {
            return this.reader.peek();
        }
        read() {
            return this.reader.readChar();
        }
        debug(test = Scanner.test.ident) {
            this.scan(test).then(v => console.log('scanned', '"' + v[0] + '"', v[1] === null ? null : Error[v[1]]));
        }
    }
    Scanner.test = {
        ident: (s) => (s >= 'a' && s <= 'z') ||
            (s >= 'A' && s <= 'Z') ||
            (s >= '0' && s <= '9') ||
            s === '_',
        digit: (s) => s >= '0' && s <= '9',
        letter: (s) => (s >= 'a' && s <= 'z') || (s >= 'A' && s <= 'Z'),
        whitespace: (s) => (s === ' ' || s === '\t' || s === '\v'),
        notQuot: (s) => s !== '\''
    };
    global.Scanner = Scanner;
    var TokenKind;
    (function (TokenKind) {
        TokenKind[TokenKind["whitespace"] = 0] = "whitespace";
        TokenKind[TokenKind["identifier"] = 1] = "identifier";
        TokenKind[TokenKind["lparen"] = 2] = "lparen";
        TokenKind[TokenKind["rparen"] = 3] = "rparen";
        TokenKind[TokenKind["pipe"] = 4] = "pipe";
        TokenKind[TokenKind["pipepipe"] = 5] = "pipepipe";
        TokenKind[TokenKind["amp"] = 6] = "amp";
        TokenKind[TokenKind["ampamp"] = 7] = "ampamp";
        TokenKind[TokenKind["lt"] = 8] = "lt";
        TokenKind[TokenKind["ltlt"] = 9] = "ltlt";
        TokenKind[TokenKind["ltlparen"] = 10] = "ltlparen";
        TokenKind[TokenKind["ltltlt"] = 11] = "ltltlt";
        TokenKind[TokenKind["gt"] = 12] = "gt";
        TokenKind[TokenKind["gtgt"] = 13] = "gtgt";
        TokenKind[TokenKind["hash"] = 14] = "hash";
        TokenKind[TokenKind["dol"] = 15] = "dol";
        TokenKind[TokenKind["lbrace"] = 16] = "lbrace";
        TokenKind[TokenKind["rbrace"] = 17] = "rbrace";
        TokenKind[TokenKind["semicolon"] = 18] = "semicolon";
        TokenKind[TokenKind["unknown"] = 19] = "unknown";
        TokenKind[TokenKind["newline"] = 20] = "newline";
        TokenKind[TokenKind["backslash"] = 21] = "backslash";
        TokenKind[TokenKind["quot"] = 22] = "quot";
        TokenKind[TokenKind["dblquot"] = 23] = "dblquot";
        TokenKind[TokenKind["backtick"] = 24] = "backtick";
        TokenKind[TokenKind["sub"] = 25] = "sub";
        TokenKind[TokenKind["pipeamp"] = 26] = "pipeamp";
        TokenKind[TokenKind["oneamp"] = 27] = "oneamp";
        TokenKind[TokenKind["gtamp"] = 28] = "gtamp";
        TokenKind[TokenKind["redirect1"] = 29] = "redirect1";
        TokenKind[TokenKind["redirect2"] = 30] = "redirect2";
        TokenKind[TokenKind["redirect1to2"] = 31] = "redirect1to2";
        TokenKind[TokenKind["redirect2to1"] = 32] = "redirect2to1";
    })(TokenKind || (TokenKind = {}));
    let operators = {
        '(': TokenKind.lparen,
        ')': TokenKind.rparen,
        '|': {
            '|': TokenKind.pipe,
            '||': TokenKind.pipepipe,
            '|&': TokenKind.pipeamp
        },
        '&': {
            '&': TokenKind.amp,
            '&&': TokenKind.ampamp
        },
        '<': {
            '<': TokenKind.lt,
            '<(': TokenKind.ltlparen,
            '<<': {
                '<<': TokenKind.ltlt,
                '<<<': TokenKind.ltltlt
            }
        },
        '>': {
            '>': TokenKind.gt,
            '>>': TokenKind.gtgt,
            '>&': TokenKind.gtamp
        },
        '$': {
            '$': TokenKind.dol,
            '$(': TokenKind.sub
        },
        ';': TokenKind.semicolon,
        '\n': TokenKind.newline,
        '\\': TokenKind.backslash,
        '\'': TokenKind.quot,
        '"': TokenKind.dblquot,
        '`': TokenKind.backtick
    };
    let notOperator = (s) => !operators.hasOwnProperty(s);
    let nonOpIdent = (s) => s !== ' ' && s !== '\t' && s !== '\v' && !operators.hasOwnProperty(s);
    class Token {
    }
    class Lexer {
        constructor(s) {
            this.scanOverride = null;
            this.scanner = s;
        }
        debug() {
            return __awaiter(this, void 0, Promise, function* () {
                let t;
                let err;
                let results = [];
                while ([t, err] = yield this.next()) {
                    if (t === null) {
                        results.push({ token: null, value: null, error: Error[err] });
                        if (err !== null) {
                            break;
                        }
                        continue;
                    }
                    results.push({ token: TokenKind[t.kind], value: t.value, error: Error[err] || err });
                    if (err !== null) {
                        break;
                    }
                }
                global.lastResults = results;
                global.console.table(results);
            });
        }
        read() {
            return __awaiter(this, void 0, Promise, function* () {
                let val = [null, null];
                let [c, err] = yield this.scanner.peek();
                if (err !== null) {
                    val[1] = err;
                    return val;
                }
                if (notOperator(c)) {
                    if (Scanner.test.whitespace(c)) {
                        let [s, err] = yield this.scanner.scan(Scanner.test.whitespace);
                        if (err !== null && err !== Error.eof) {
                            val[1] = err;
                            return val;
                        }
                        val[0] = {
                            kind: TokenKind.whitespace,
                            value: s
                        };
                        return val;
                    }
                    let [s, err] = yield this.scanner.scan(nonOpIdent);
                    if (err !== null && err !== Error.eof) {
                        val[1] = err;
                        return val;
                    }
                    val[0] = {
                        kind: TokenKind.identifier,
                        value: s
                    };
                    return val;
                }
                let tok;
                [c, err] = yield this.scanner.read();
                if (err !== null) {
                    val[1] = err;
                    return val;
                }
                if (typeof operators[c] === 'object') {
                    let at = operators[c];
                    let ch;
                    while ([ch, err] = yield this.scanner.peek(), err === null) {
                        if (!at.hasOwnProperty(c + ch)) {
                            tok = at[c];
                            break;
                        }
                        [ch, err] = yield this.scanner.read();
                        if (err !== null) {
                            val[1] = err;
                            return val;
                        }
                        if (typeof at[c + ch] === 'object') {
                            c = c + ch;
                            at = at[c];
                            continue;
                        }
                        c = c + ch;
                        tok = at[c];
                        break;
                    }
                    if (err !== null) {
                        tok = at[c];
                    }
                }
                else {
                    tok = operators[c];
                }
                if (tok === TokenKind.backslash) {
                    [c, err] = yield this.scanner.read();
                    if (err !== null) {
                        val[1] = err === Error.closed || err === Error.eof ? Error.unexpectedEof : err;
                        return val;
                    }
                    if (c === '\n') {
                        tok = TokenKind.backslash;
                    }
                    else {
                        tok = TokenKind.identifier;
                    }
                    console.log('got "' + c + '"');
                }
                val[0] = {
                    kind: tok,
                    value: c
                };
                return val;
            });
        }
        next() {
            return __awaiter(this, void 0, Promise, function* () {
                if (this.scanOverride !== null) {
                    let [s, err] = yield this.scanner.scan(this.scanOverride);
                    this.scanOverride = null;
                    if (err !== null) {
                        return [null, err];
                    }
                    let ch;
                    [ch, err] = yield this.scanner.read();
                    return [
                        {
                            kind: TokenKind.identifier,
                            value: s
                        },
                        err
                    ];
                }
                let val = '';
                let kind = null;
                let token = null;
                let error = null;
                while (true) {
                    let [tok, err] = yield this.read();
                    if (err !== null) {
                        error = err;
                        break;
                    }
                    if (tok.kind !== TokenKind.backslash) {
                        val += tok.value;
                        kind = tok.kind;
                    }
                    if (kind === null) {
                        continue;
                    }
                    if (kind === TokenKind.identifier) {
                        let [c, err] = yield this.scanner.peek();
                        if (err !== null) {
                            if (err !== Error.closed && err !== Error.eof) {
                                error = err;
                            }
                            break;
                        }
                        if (c === '\\' || (notOperator(c) && !Scanner.test.whitespace(c))) {
                            continue;
                        }
                        break;
                    }
                    if (kind === TokenKind.whitespace) {
                        let [c, err] = yield this.scanner.peek();
                        if (err !== null) {
                            if (err !== Error.closed && err !== Error.eof) {
                                error = err;
                            }
                            break;
                        }
                        if (Scanner.test.whitespace(c)) {
                            continue;
                        }
                    }
                    break;
                }
                if (error === null) {
                    token = {
                        kind: kind,
                        value: val
                    };
                }
                return [token, error];
            });
        }
    }
    global.Lexer = Lexer;
    var NodeKind;
    (function (NodeKind) {
        NodeKind[NodeKind["sequence"] = 1] = "sequence";
        NodeKind[NodeKind["join"] = 2] = "join";
        NodeKind[NodeKind["ident"] = 4] = "ident";
        NodeKind[NodeKind["split"] = 8] = "split";
        NodeKind[NodeKind["whitespace"] = 16] = "whitespace";
    })(NodeKind || (NodeKind = {}));
    class Sequence {
        constructor(parent) {
            this.kind = NodeKind.sequence;
            this.body = [];
            this.parent = parent;
        }
        parse(t, lex) {
            return [this, null];
        }
        last() {
            if (this.body.length === 0) {
                return [null, Error.unexpectedToken];
            }
            return [this.body[this.body.length - 1], null];
        }
        pop() {
            if (this.body.length === 0) {
                return [null, Error.unexpectedToken];
            }
            return [this.body.pop(), null];
        }
        push(ast) {
            this.body.push(ast);
            return null;
        }
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                console.log('Generic Sequence run');
                for (let ast of this.body) {
                    console.log('ran: ', yield ast.run(host, stdin, stdout, stderr));
                }
                return 0;
            });
        }
    }
    class Join {
        constructor(parent, left, right) {
            this.kind = NodeKind.join;
            this.parent = parent;
            this.left = left;
            this.right = right;
        }
        findScript() {
            let parent = this.parent;
            while (parent !== null && !(parent instanceof Script)) {
                parent = parent.parent;
            }
            return parent;
        }
        parse(t, lex) {
            console.log('Join shouldn\'t be parsing');
            return [this, null];
        }
        pop() {
            if (this.right === null) {
                return [null, Error.unexpectedToken];
            }
            let right = this.right;
            this.right = null;
            return [right, null];
        }
        push(ast) {
            if (this.right !== null) {
                return Error.unexpectedToken;
            }
            this.right = ast;
            return null;
        }
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                console.log('Generic Join run');
                let st1 = yield this.left.run(host, stdin, stdout, stderr);
                let st2 = yield this.right.run(host, stdin, stdout, stderr);
                console.log('Join ended:', st1, st2);
                return st1 + st2;
            });
        }
    }
    class Pipe extends Join {
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let rw = new ReadWriter();
                let left = this.left.run(host, stdin, rw, stderr);
                let right = this.right.run(host, rw, stdout, stderr);
                let status = yield Promise.race([left, right]);
                rw.close();
                return status;
            });
        }
    }
    class And extends Join {
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let status = yield this.left.run(host, stdin, stdout, stderr);
                if (status === 0) {
                    status = yield this.right.run(host, stdin, stdout, stderr);
                }
                return status;
            });
        }
    }
    class Or extends Join {
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let status = yield this.left.run(host, stdin, stdout, stderr);
                if (status !== 0) {
                    status = yield this.right.run(host, stdin, stdout, stderr);
                }
                return status;
            });
        }
    }
    class File extends ReadWriter {
        constructor(filename, content, changed) {
            super();
            this.changed = null;
            this.content = '';
            this.filename = filename;
            this.changed = changed;
            if (content) {
                this.content = content;
                super.write(content);
            }
        }
        write(s) {
            let err = super.write(s);
            if (err !== null) {
                return err;
            }
            this.content += s;
            console.log('written', this.content, this.changed);
            this.changed && this.changed(this.content);
            return null;
        }
        clear() {
            if (this.err !== null) {
                return this.err;
            }
            this.content = '';
            this.changed && this.changed(this.content);
            return null;
        }
    }
    global.FileStream = File;
    class Write extends Join {
        constructor(...args) {
            super(...args);
            this.clear = true;
        }
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let fnrw = new ReadWriter();
                let status = yield this.right.run(host, stdin, fnrw, stderr);
                let rw = new ReadWriter();
                let [s, err] = fnrw.readSync();
                if (err !== null) {
                    return -1;
                }
                let file = this.findScript().getFile(s);
                if (this.clear) {
                    err = file.clear();
                    if (err !== null) {
                        return -2;
                    }
                }
                status = yield this.left.run(host, stdin, file, stderr);
                err = file.close();
                return status !== 0 ? status : (err === null ? 0 : 1);
            });
        }
    }
    class Append extends Write {
        constructor(...args) {
            super(...args);
            this.clear = false;
        }
    }
    class Read extends Join {
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let fnrw = new ReadWriter();
                let status = yield this.right.run(host, stdin, fnrw, stderr);
                let rw = new ReadWriter();
                let [s, err] = fnrw.readSync();
                if (err !== null) {
                    return -1;
                }
                let file = this.findScript().getFile(s);
                file.close();
                status = yield this.left.run(host, file, stdout, stderr);
                return status !== 0 ? status : (err === null ? 0 : 1);
            });
        }
    }
    class ReadStr extends Join {
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let fnrw = new ReadWriter();
                let status = yield this.right.run(host, stdin, fnrw, stderr);
                fnrw.close();
                status = yield this.left.run(host, fnrw, stdout, stderr);
                return status;
            });
        }
    }
    let joinTokens = {
        [TokenKind.lt]: Read,
        [TokenKind.ltltlt]: ReadStr,
        [TokenKind.gt]: Write,
        [TokenKind.gtgt]: Append,
        [TokenKind.pipe]: Pipe,
        [TokenKind.pipepipe]: Or,
        [TokenKind.ampamp]: And
    };
    let joinFile = {
        [TokenKind.ltltlt]: true,
        [TokenKind.lt]: true,
        [TokenKind.gt]: true,
        [TokenKind.gtgt]: true
    };
    class Command extends Sequence {
        constructor(...args) {
            super(...args);
            this.joined = false;
            this.paren = false;
        }
        parse(t, lex) {
            let command;
            let join;
            let parent;
            let sub;
            switch (t.kind) {
                case TokenKind.newline:
                    parent = this.parent;
                    while (parent !== null && !(parent instanceof Script)) {
                        parent = parent.parent;
                    }
                    if (parent === null) {
                        return [null, Error.unknownError];
                    }
                    return [parent, null];
                case TokenKind.identifier:
                    if (this.joined) {
                        return [null, Error.unexpectedToken];
                    }
                    this.body.push(new Ident(this, t.value));
                    return [this, null];
                case TokenKind.lparen:
                    if (this.body.length !== 0) {
                        return [null, Error.unexpectedToken];
                    }
                    command = new ParenCommand(this);
                    this.push(command);
                    let cmd = new Command(command);
                    command.push(cmd);
                    return [cmd, null];
                case TokenKind.rparen:
                    parent = this.parent;
                    while (parent !== null && !((parent instanceof Command) && parent.paren)) {
                        parent = parent.parent;
                    }
                    if (parent === null) {
                        return [null, Error.unexpectedToken];
                    }
                    if (parent instanceof Sub) {
                        return [parent.parent, null];
                    }
                    parent.joined = true;
                    return [parent, null];
                case TokenKind.whitespace:
                    if (this.body.length > 0 && (this.last()[0].kind & (NodeKind.ident | NodeKind.split)) !== 0) {
                        this.body.push(new Whitespace(this, t.value));
                    }
                    return [this, null];
                case TokenKind.dol:
                    let v = new Variable(this);
                    this.body.push(v);
                    return [v, null];
                case TokenKind.sub:
                    sub = new Sub(this);
                    this.body.push(sub);
                    command = new Command(sub);
                    sub.push(command);
                    return [command, null];
                case TokenKind.backtick:
                    parent = this.parent;
                    while (parent !== null && !(parent instanceof Sub)) {
                        console.log(parent);
                        parent = parent.parent;
                    }
                    if (parent !== null) {
                        return [parent.parent, null];
                    }
                    sub = new Sub(this);
                    this.body.push(sub);
                    command = new Command(sub);
                    sub.push(command);
                    return [command, null];
                case TokenKind.quot:
                    let q = new Quote(this);
                    this.push(q);
                    lex.scanOverride = Scanner.test.notQuot;
                    return [q, null];
                case TokenKind.dblquot:
                    let dq = new DblQuote(this);
                    this.push(dq);
                    return [dq, null];
            }
            if (!this.joined && this.body.length === 0) {
                return [null, Error.unexpectedToken];
            }
            if (joinTokens.hasOwnProperty(t.kind)) {
                let [_, err] = this.parent.pop();
                if (err !== null) {
                    return [null, err];
                }
                command = (joinFile.hasOwnProperty(t.kind) ? new NotCommand(this) : new Command(this));
                join = new joinTokens[t.kind](this.parent, this, command);
                this.parent.push(join);
                return [command, null];
            }
            return [this, Error.unknownToken];
        }
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let rw = new ReadWriter();
                let oargs = [];
                let status = 0;
                let first = true;
                let err;
                let args = [];
                let arg = '';
                let last = NodeKind.whitespace;
                for (let ast of this.body) {
                    if (ast.kind === NodeKind.whitespace) {
                        if (last !== NodeKind.whitespace) {
                            args.push(arg);
                            arg = '';
                        }
                        last = ast.kind;
                        continue;
                    }
                    status = yield ast.run(host, stdin, rw, stderr);
                    let s;
                    [s, err] = rw.readSync();
                    if (err !== null) {
                        console.log('weird error reading from buffer');
                    }
                    if (ast.kind === NodeKind.ident) {
                        arg += s;
                    }
                    else {
                        let split = s.split(/[\n \t\v]+/g);
                        arg += split[0];
                        for (let i = 1; i < split.length; i++) {
                            args.push(arg);
                            arg = split[i];
                        }
                    }
                    last = ast.kind;
                }
                if (last !== NodeKind.whitespace) {
                    args.push(arg);
                }
                if (args.length > 0) {
                    console.log('Command resolved:', args, err ? Error[err] : '');
                    let promise = host.exec(args, stdin, stdout, stderr);
                    promise.then((v) => console.log('finished in exec', v));
                    promise.catch((v) => console.log('caught in exec', v));
                    status = yield promise;
                    console.log('done awaiting in bashast', promise, status);
                }
                return status;
            });
        }
    }
    class NotCommand extends Command {
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let status;
                let first = true;
                for (let ast of this.body) {
                    if (!first) {
                        stdout.write(' ');
                    }
                    else {
                        first = false;
                    }
                    status = yield ast.run(host, stdin, stdout, stderr);
                }
                return status;
            });
        }
    }
    class ParenCommand extends NotCommand {
        constructor(parent) {
            super(parent);
            this.paren = true;
        }
    }
    class Script extends Command {
        constructor() {
            super(null);
            this.getFile = (filename) => { return new File(filename); };
        }
        parse(t, lex) {
            if (t.kind === TokenKind.whitespace) {
                return [this, null];
            }
            let command = new Command(this);
            this.body.push(command);
            let err;
            [command, err] = command.parse(t, lex);
            return [command, err];
        }
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                console.log('Script run');
                for (let ast of this.body) {
                    console.log('ran from script: ', yield ast.run(host, stdin, stdout, stderr));
                }
                return 0;
            });
        }
    }
    global.Script = Script;
    class Ident {
        constructor(parent, text) {
            this.kind = NodeKind.ident;
            this.parent = parent;
            this.text = text;
        }
        parse(t, lex) {
            return [this, Error.unknownError];
        }
        pop() {
            return [null, Error.unknownError];
        }
        push(ast) {
            if (ast.kind === NodeKind.ident) {
                this.text = ast.text;
                return null;
            }
            return Error.unknownError;
        }
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                stdout.write(this.text);
                return 0;
            });
        }
    }
    class Whitespace extends Ident {
        constructor(parent, text) {
            super(parent, text);
            this.kind = NodeKind.whitespace;
        }
    }
    class Quote extends Ident {
        constructor(parent) {
            super(parent, '');
            this.kind = NodeKind.ident;
            this.joined = false;
        }
        parse(t, lex) {
            this.text = t.value;
            return [this.parent, null];
        }
    }
    class DblQuote extends Sequence {
        constructor(...args) {
            super(...args);
            this.kind = NodeKind.ident;
            this.joined = false;
        }
        parse(t, lex) {
            let sub;
            let command;
            switch (t.kind) {
                case TokenKind.dblquot:
                    return [this.parent, null];
                case TokenKind.dol:
                    let v = new Variable(this);
                    this.body.push(v);
                    return [v, null];
                case TokenKind.sub:
                    sub = new Sub(this);
                    sub.kind = NodeKind.ident;
                    this.body.push(sub);
                    command = new Command(sub);
                    sub.push(command);
                    return [command, null];
                case TokenKind.backtick:
                    let parent = this.parent;
                    while (parent !== null && !(parent instanceof Sub)) {
                        console.log(parent);
                        parent = parent.parent;
                    }
                    if (parent !== null) {
                        return [parent.parent, null];
                    }
                    sub = new Sub(this);
                    sub.kind = NodeKind.ident;
                    this.body.push(sub);
                    command = new Command(sub);
                    sub.push(command);
                    return [command, null];
                default:
                    this.push(new Ident(this, t.value));
                    return [this, null];
            }
        }
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let status;
                for (let ast of this.body) {
                    status = yield ast.run(host, stdin, stdout, stderr);
                }
                return status;
            });
        }
    }
    class Variable {
        constructor(parent) {
            this.kind = NodeKind.split;
            this.ident = '';
            this.parent = parent;
        }
        parse(t, lex) {
            if (t.kind === TokenKind.identifier) {
                this.ident += t.value;
                return [this, null];
            }
            return this.parent.parse(t, lex);
        }
        pop() {
            return [null, Error.unknownError];
        }
        push() {
            return Error.unknownError;
        }
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                stdout.write(host.env(this.ident));
                return 0;
            });
        }
    }
    class Sub extends NotCommand {
        constructor(...args) {
            super(...args);
            this.kind = NodeKind.split;
            this.paren = true;
        }
        run(host, stdin, stdout, stderr) {
            return __awaiter(this, void 0, Promise, function* () {
                let status;
                let rw = new ReadWriter();
                for (let ast of this.body) {
                    status = yield ast.run(host, stdin, rw, stderr);
                }
                let [str, err] = rw.readSync();
                stdout.write(str[str.length - 1] === '\n' ? str.substring(0, str.length - 1) : str);
                return status;
            });
        }
    }
    class Parser {
        constructor(l) {
            this.lexer = l;
        }
        parse() {
            return __awaiter(this, void 0, Promise, function* () {
                let script = new Script();
                let ctx = script;
                let last = null;
                let tok = null;
                let err = null;
                while (err === null) {
                    [tok, err] = yield this.lexer.next();
                    if (err !== null) {
                        break;
                    }
                    [ctx, err] = yield ctx.parse(tok, this.lexer);
                }
                return [script, err];
            });
        }
        static Parse(input, lex) {
            return __awaiter(this, void 0, Promise, function* () {
                let s = new Scanner(input);
                let l = new Lexer(s);
                let p = new Parser(l);
                return p.parse();
            });
        }
        static ParseString(input) {
            return __awaiter(this, void 0, Promise, function* () {
                let r = new ReadWriter();
                r.write(input);
                r.close();
                let s = new Scanner(r);
                let l = new Lexer(s);
                let p = new Parser(l);
                return p.parse();
            });
        }
        static debug(input) {
            return __awaiter(this, void 0, Promise, function* () {
                let [s, err] = yield this.ParseString(input);
                console.log(s, Error[err]);
                s.run({
                    exec: (args, stdin, stdout, stderr) => __awaiter(this, void 0, Promise, function* () {
                        console.log('executed:', args);
                        stdout && stdout.write('<result of ' + args.join(';') + '>');
                        return 0;
                    }),
                    env: (name) => {
                        console.log('resolved var:', name);
                        return 'some_' + name + '_var';
                    }
                }, null, null, null);
            });
        }
    }
    global.Parser = Parser;
})(window);
//# sourceMappingURL=bash.js.map